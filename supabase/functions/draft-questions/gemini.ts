// Google Gemini for draft-questions: one generateContent call with the worksheet PDF inline and a
// JSON schema for the answer. No Deno-only APIs, so it can be tested with a stand-in fetch.
// API: https://ai.google.dev/api/generate-content (v1beta models.generateContent).

/**
 * The default model (GEMINI_MODEL to change it): Google's fastest, most cost-effective stable model.
 * Measured on real grade 5 worksheets (2026-12-10): 3-8 s, correct answers, and it reads stacked
 * fractions from the PDF faithfully; gemini-flash-latest took 20-66 s and was often overloaded.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'

/**
 * Tried when the main model is overloaded (GEMINI_FALLBACK_MODEL; "" turns it off): Google's alias
 * for its current Flash model (slower, but a different model with its own capacity).
 */
export const DEFAULT_GEMINI_FALLBACK = 'gemini-flash-latest'

import { count, fail, MESSAGES } from './result.ts'
import type { DraftResult } from './result.ts'

export { MESSAGES }
export type { DraftResult }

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
  /** Retry once after a rate limit. Off when another provider can take over at once. */
  retryRateLimit?: boolean
  /**
   * A lighter model for the retry after "high demand" (503) or another server error, instead of
   * waiting on the same busy model (Google's free Flash model is often overloaded).
   */
  fallbackModel?: string
  fetchFn?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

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
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number }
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
  const tokens = {
    input: count(data.usageMetadata?.promptTokenCount),
    output: count(data.usageMetadata?.candidatesTokenCount),
  }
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
  return { ok: true, text, tokens }
}

/**
 * Drafts with Gemini. Retries once on a rate limit, an overloaded server or a network error,
 * within `budgetMs` overall, then gives the teacher a clear message.
 */
export async function draftWithGemini(req: DraftRequest): Promise<DraftResult> {
  const fetchFn = req.fetchFn ?? fetch
  const sleep = req.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const deadline = Date.now() + (req.budgetMs ?? 110_000)
  const urlFor = (model: string) =>
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  let url = urlFor(req.model)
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
      if ((res.status === 429 && req.retryRateLimit !== false) || res.status >= 500) {
        if (res.status >= 500 && req.fallbackModel && req.fallbackModel !== req.model) {
          url = urlFor(req.fallbackModel)
        } else {
          await sleep(1000)
        }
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
