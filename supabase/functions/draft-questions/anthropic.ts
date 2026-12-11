// Claude for draft-questions (paid; the last provider in the default chain). The PDF goes in as a
// document block, with the draft's JSON schema as a structured output.
import Anthropic from 'npm:@anthropic-ai/sdk'
import { count, fail, MESSAGES } from './result.ts'
import type { DraftResult } from './result.ts'

export const DEFAULT_CLAUDE_MODEL = 'claude-sonnet-5-5'

export async function draftWithClaude(req: {
  apiKey: string
  model: string
  system: string
  user: string
  pdfBase64: string
  schema: unknown
  maxTokens: number
  budgetMs: number
}): Promise<DraftResult> {
  const anthropic = new Anthropic({ apiKey: req.apiKey, timeout: req.budgetMs, maxRetries: 1 })
  let response: Anthropic.Beta.BetaMessage
  try {
    response = await anthropic.beta.messages.create({
      model: req.model,
      max_tokens: req.maxTokens,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: req.schema } },
      // If the model declines (a safety classifier false positive), the API retries on a fallback model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: req.system,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'document',
              source: { type: 'base64', media_type: 'application/pdf', data: req.pdfBase64 },
            },
            { type: 'text', text: req.user },
          ],
        },
      ],
    } as Anthropic.Beta.MessageCreateParamsNonStreaming)
  } catch (error) {
    const detail = `Claude: ${error instanceof Error ? error.message : String(error)}`.slice(0, 500)
    if (error instanceof Anthropic.RateLimitError) return fail(429, MESSAGES.busy, detail)
    // Usually a file Claude can't open (encrypted or damaged PDF, too many pages).
    if (error instanceof Anthropic.BadRequestError) return fail(422, MESSAGES.badPdf, detail)
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError ||
      error instanceof Anthropic.NotFoundError
    ) {
      return fail(503, MESSAGES.notSetUp, detail)
    }
    return fail(502, MESSAGES.unreachable, detail)
  }
  if (response.stop_reason === 'refusal') {
    return fail(422, MESSAGES.unreadable, 'Claude refused')
  }
  if (response.stop_reason === 'max_tokens') {
    return fail(502, MESSAGES.incomplete, 'Claude hit max_tokens')
  }
  const out = response.content.find((b) => b.type === 'text')
  const text = out && out.type === 'text' ? out.text : ''
  if (!text) return fail(502, MESSAGES.incomplete, 'Claude returned no text')
  return {
    ok: true,
    text,
    tokens: {
      input: count(response.usage.input_tokens),
      output: count(response.usage.output_tokens),
    },
  }
}
