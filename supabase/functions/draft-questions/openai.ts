// OpenAI-compatible chat completions (Groq, Cerebras, OpenRouter) for draft-questions. One call,
// the worksheet as text (or, for OpenRouter, the PDF itself through its free PDF parser), and the
// draft's JSON schema as a structured output. A model that refuses the schema is asked again in
// plain JSON mode; the reply is checked the same way either way. No Deno-only APIs, so it can be
// tested with a stand-in fetch.
import { count, fail, MESSAGES } from './result.ts'
import type { DraftResult } from './result.ts'

export type ChatRequest = {
  /** The chat completions URL, e.g. https://api.groq.com/openai/v1/chat/completions. */
  url: string
  apiKey: string
  model: string
  system: string
  /** The user turn's text (the worksheet's text, or the request that goes with the PDF). */
  user: string
  /** The PDF itself, base64, for providers that read files (OpenRouter). */
  pdfBase64?: string
  schema: unknown
  /** Strict structured outputs (Groq's and Cerebras' gpt-oss and qwen models support it). */
  strict: boolean
  maxTokens: number
  /** Provider-specific extras (OpenRouter's PDF parser plugin). */
  extra?: Record<string, unknown>
  headers?: Record<string, string>
  budgetMs?: number
  /** Retry once after a rate limit. Off when another provider can take over at once. */
  retryRateLimit?: boolean
  fetchFn?: typeof fetch
  sleep?: (ms: number) => Promise<void>
}

type ChatResponse = {
  choices?: {
    finish_reason?: string
    message?: { content?: string | null; refusal?: string | null }
  }[]
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

/** The request body; `json` picks a strict schema or plain JSON mode. */
export function chatBody(req: ChatRequest, json: 'schema' | 'object') {
  const content = req.pdfBase64
    ? [
        { type: 'text', text: req.user },
        {
          type: 'file',
          file: {
            filename: 'worksheet.pdf',
            file_data: `data:application/pdf;base64,${req.pdfBase64}`,
          },
        },
      ]
    : req.user
  return {
    model: req.model,
    max_tokens: req.maxTokens,
    messages: [
      { role: 'system', content: req.system },
      { role: 'user', content },
    ],
    response_format:
      json === 'schema'
        ? {
            type: 'json_schema',
            json_schema: { name: 'draft', strict: req.strict, schema: req.schema },
          }
        : { type: 'json_object' },
    ...req.extra,
  }
}

/** An HTTP error as a status and message for the teacher (and a detail for the logs). */
export function chatError(status: number, raw: string, label: string): DraftResult {
  let message = raw
  try {
    const body = JSON.parse(raw) as { error?: { message?: string } | string }
    message = typeof body.error === 'string' ? body.error : (body.error?.message ?? raw)
  } catch {
    // Not JSON: keep the raw text for the logs.
  }
  const detail = `${label} ${status}: ${message.slice(0, 500)}`
  // 413: over the free tier's tokens a minute (Groq). Busy too: the next provider takes over.
  if (status === 429 || status === 413) return fail(429, MESSAGES.busy, detail)
  // A wrong or unpaid key, or a model name that doesn't exist: our setup, not the teacher's.
  if (status === 401 || status === 402 || status === 403 || status === 404) {
    return fail(503, MESSAGES.notSetUp, detail)
  }
  // Too long for the model, or a request it can't take: let the next provider try.
  if (status === 400 || status === 422) return fail(422, MESSAGES.badPdf, detail)
  return fail(502, MESSAGES.unreachable, detail)
}

/**
 * A 400 worth asking again in plain JSON mode: the model doesn't do structured outputs, or (Groq's
 * json_validate_failed, "Failed to generate JSON") its strict output didn't come out right this time.
 */
export function schemaRefused(status: number, raw: string): boolean {
  return (
    status === 400 &&
    /response_format|json_schema|structured|schema|json_validate_failed|failed to generate json/i.test(
      raw,
    )
  )
}

/** Reads a successful response into the JSON text, or why there isn't one. */
export function chatAnswer(data: ChatResponse, label: string): DraftResult {
  const choice = data.choices?.[0]
  if (!choice) return fail(502, MESSAGES.incomplete, `${label} returned no choices`)
  if (choice.message?.refusal) {
    return fail(
      422,
      MESSAGES.unreadable,
      `${label} refused: ${choice.message.refusal.slice(0, 200)}`,
    )
  }
  if (choice.finish_reason === 'length') {
    return fail(502, MESSAGES.incomplete, `${label} hit max_tokens`)
  }
  if (choice.finish_reason === 'content_filter') {
    return fail(422, MESSAGES.unreadable, `${label} stopped: content_filter`)
  }
  const text = choice.message?.content ?? ''
  if (!text.trim()) return fail(502, MESSAGES.incomplete, `${label} returned no text`)
  return {
    ok: true,
    text,
    tokens: {
      input: count(data.usage?.prompt_tokens),
      output: count(data.usage?.completion_tokens),
    },
  }
}

/**
 * Drafts with an OpenAI-compatible API. Retries once on an overloaded server or a network error
 * (and on a rate limit when `retryRateLimit`), within `budgetMs` overall.
 */
export async function draftWithChat(req: ChatRequest, label: string): Promise<DraftResult> {
  const fetchFn = req.fetchFn ?? fetch
  const sleep = req.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)))
  const deadline = Date.now() + (req.budgetMs ?? 90_000)
  let json: 'schema' | 'object' = 'schema'
  let last: DraftResult = fail(502, MESSAGES.unreachable, `${label} was not called`)
  for (let attempt = 0; attempt < 3; attempt++) {
    const left = deadline - Date.now()
    if (left <= 1000) break
    let res: Response
    try {
      res = await fetchFn(req.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${req.apiKey}`,
          ...req.headers,
        },
        body: JSON.stringify(chatBody(req, json)),
        signal: AbortSignal.timeout(left),
      })
    } catch (error) {
      last = fail(502, MESSAGES.unreachable, `${label} request failed: ${String(error)}`)
      if (attempt >= 1) break
      continue
    }
    if (!res.ok) {
      const raw = await res.text()
      if (json === 'schema' && schemaRefused(res.status, raw)) {
        // The model can't do structured outputs: ask for plain JSON (the reply is checked anyway).
        json = 'object'
        last = chatError(res.status, raw, label)
        continue
      }
      last = chatError(res.status, raw, label)
      const retry = (res.status === 429 && req.retryRateLimit !== false) || res.status >= 500
      if (retry && attempt < 2) {
        await sleep(1000)
        continue
      }
      return last
    }
    let data: ChatResponse
    try {
      data = (await res.json()) as ChatResponse
    } catch {
      return fail(502, MESSAGES.incomplete, `${label} response was not JSON`)
    }
    return chatAnswer(data, label)
  }
  return last
}
