// Google Gemini for draft-questions: one generateContent call with the worksheet PDF inline and a
// JSON schema for the answer. No Deno-only APIs, so it can be tested with a stand-in fetch.
// API: https://ai.google.dev/api/generate-content (v1beta models.generateContent).

/** The default model: Google's alias for its current Flash model, so a model retirement doesn't
 * break drafting (Google emails two weeks before the model behind it changes). Pin one with the
 * GEMINI_MODEL secret, e.g. gemini-3.8-flash. */
export const DEFAULT_GEMINI_MODEL = 'gemini-flash-latest'

/** What the teacher sees for each kind of failure (the same words the Claude path uses). */
export const MESSAGES = {
  busy: 'The question writer is busy. Try again in a minute.',
  notSetUp: 'Drafting from worksheets is not set up yet.',
  badPdf: "We couldn't open this PDF. Try another file.",
  unreadable: "We couldn't read this worksheet. Try another PDF.",
  incomplete: 'The draft came back incomplete. Try fewer questions.',
  unreachable: "We couldn't reach the question writer. Try again in a minute.",
} as const

export type DraftRequest = {
  apiKey: string
  model: string
  /** The instructions (systemInstruction). */
  system: string
  /** The user turn's text, after the PDF. */
  prompt: string
  /** The worksheet, base64. */
  pdfBase64: string
  /** JSON Schema the answer must follow (responseJsonSchema). */
  schema: unknown
  maxOutputTokens: number
  /** Total time allowed, retry included (the edge function is stopped after about 150 s). */
  budgetMs?: number
  fetchFn?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

export type DraftResult =
  | { ok: true; text: string; usage: unknown }
  | { ok: false; status: number; error: string; detail: string }

/** Finish reasons that mean the model wouldn't (or mustn't) write this answer. */
const BLOCKED = new Set([
  'SAFETY',
  'RECITATION',
  'LANGUAGE',
  'BLOCKLIST',
  'PROHIBITED_CONTENT',
  'SPII',
  'OTHER',
])

type GeminiResponse = {
  promptFeedback?: { blockReason?: string }
  candidates?: {
    finishReason?: string
    content?: { parts?: { text?: string; thought?: boolean }[] }
  }[]
  usageMetadata?: unknown
}

function fail(status: number, error: string, detail: string): DraftResult {
  return { ok: false, status, error, detail }
}

/** The request body, kept separate so it can be checked in tests. */
export function geminiBody(req: DraftRequest) {
  return {
    systemInstruction: { parts: [{ text: req.system }] },
    contents: [
      {
        role: 'user',
        parts: [
          { inlineData: { mimeType: 'application/pdf', data: req.pdfBase64 } },
          { text: req.prompt },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: req.schema,
      maxOutputTokens: req.maxOutputTokens,
      // Reading a worksheet is mostly extraction: low thinking cuts cost and latency. Gemini 3+ only
      // (the default alias is); a pinned GEMINI_MODEL from an older family rejects this field.
      thinkingConfig: { thinkingLevel: 'LOW' },
    },
  }
}

/** An HTTP error from Gemini, as a status and message for the teacher (and a detail for the logs). */
export function geminiError(status: number, raw: string): DraftResult {
  let message = raw
  try {
    message = (JSON.parse(raw) as { error?: { message?: string } }).error?.message ?? raw
  } catch {
    // Not JSON: keep the raw text for the logs.
  }
  const detail = `Gemini ${status}: ${message.slice(0, 500)}`
  if (status === 429) return fail(429, MESSAGES.busy, detail)
  // A missing, wrong or unpaid key, a model name that doesn't exist: our setup, not the teacher's.
  if (status === 401 || status === 402 || status === 403 || status === 404) {
    return fail(503, MESSAGES.notSetUp, detail)
  }
  if (status === 400 && /api key/i.test(message)) return fail(503, MESSAGES.notSetUp, detail)
  // Otherwise a request Gemini refused: usually a PDF it can't open (damaged, encrypted, too big).
  if (status === 400 || status === 413) return fail(422, MESSAGES.badPdf, detail)
  return fail(502, MESSAGES.unreachable, detail)
}

/** Reads a successful generateContent response into the JSON text, or why there isn't one. */
export function geminiAnswer(data: GeminiResponse): DraftResult {
  const usage = data.usageMetadata ?? null
  const blocked = data.promptFeedback?.blockReason
  if (blocked) return fail(422, MESSAGES.unreadable, `Gemini blocked the prompt: ${blocked}`)
  const candidate = data.candidates?.[0]
  if (!candidate) return fail(422, MESSAGES.unreadable, 'Gemini returned no candidates')
  const reason = candidate.finishReason ?? 'STOP'
  if (reason === 'MAX_TOKENS') return fail(502, MESSAGES.incomplete, 'Gemini hit maxOutputTokens')
  if (BLOCKED.has(reason)) return fail(422, MESSAGES.unreadable, `Gemini stopped: ${reason}`)
  // Thought summaries (if a model sends them) aren't part of the answer.
  const text = (candidate.content?.parts ?? [])
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('')
  if (!text) return fail(502, MESSAGES.incomplete, `Gemini returned no text (${reason})`)
  return { ok: true, text, usage }
}

/**
 * Drafts with Gemini. Retries once on a rate limit, an overloaded server or a network error,
 * within `budgetMs` overall, then gives the teacher a clear message.
 */
export async function draftWithGemini(req: DraftRequest): Promise<DraftResult> {
  const fetchFn = req.fetchFn ?? fetch
  const sleep = req.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const deadline = Date.now() + (req.budgetMs ?? 110_000)
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(req.model)}:generateContent`
  const body = JSON.stringify(geminiBody(req))
  let last: DraftResult = fail(502, MESSAGES.unreachable, 'Gemini was not called')
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = deadline - Date.now()
    if (left <= 1000) break
    let res: Response
    try {
      res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': req.apiKey },
        body,
        signal: AbortSignal.timeout(left),
      })
    } catch (error) {
      last = fail(502, MESSAGES.unreachable, `Gemini request failed: ${String(error)}`)
      continue
    }
    if (!res.ok) {
      last = geminiError(res.status, await res.text())
      // Worth one more try: busy or a server-side hiccup. Not a bad key or a bad file.
      if (res.status === 429 || res.status >= 500) {
        await sleep(1000)
        continue
      }
      return last
    }
    let data: GeminiResponse
    try {
      data = (await res.json()) as GeminiResponse
    } catch {
      return fail(502, MESSAGES.incomplete, 'Gemini response was not JSON')
    }
    return geminiAnswer(data)
  }
  return last
}
