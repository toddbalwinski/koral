// The AI providers draft-questions can use, in the order it tries them. Each has its own key (a
// Supabase function secret); a provider without a key is skipped. When one is busy (rate limit),
// down, or can't read the worksheet, the next one takes over, so the free tiers of several
// providers add up. Daily caps (DRAFT_DAILY_CAPS) stop sending work to a provider before its free
// quota runs out; the ai_calls log keeps the count.
//
// Secrets (all optional; set at least one key):
//   GEMINI_API_KEY      Google AI Studio. Reads the PDF itself. Model: GEMINI_MODEL; when it's
//                       overloaded, GEMINI_FALLBACK_MODEL (default gemini-flash-latest; "" for none).
//   GROQ_API_KEY        Groq. Reads the worksheet's text. Model: GROQ_MODEL.
//   OPENROUTER_API_KEY  OpenRouter free models. Reads the text, or the PDF through its free parser.
//   CEREBRAS_API_KEY    Cerebras (trial credit, then paid). Reads the text. Model: CEREBRAS_MODEL.
//   ANTHROPIC_API_KEY   Claude (paid). Reads the PDF itself. Model: CLAUDE_MODEL.
//   DRAFT_PROVIDERS     Order to try them, e.g. "groq,gemini" (default: Groq first when the worksheet
//                       has text, since it answers in seconds; Gemini first for scans).
//   DRAFT_DAILY_CAPS    Calls a day per provider, e.g. "groq=900,openrouter=45" (the default).
import { DEFAULT_CLAUDE_MODEL, draftWithClaude } from './anthropic.ts'
import { DEFAULT_GEMINI_FALLBACK, DEFAULT_GEMINI_MODEL, draftWithGemini } from './gemini.ts'
import { draftWithChat } from './openai.ts'
import type { DraftResult } from './result.ts'

export type ProviderId = 'gemini' | 'groq' | 'openrouter' | 'cerebras' | 'anthropic'

export type Provider = {
  id: ProviderId
  /** Shown to the teacher: "Drafted with Gemini". */
  label: string
  keyEnv: string
  modelEnv: string
  defaultModel: string
  /** Reads the PDF itself (so it also works for scanned worksheets with no text). */
  readsPdf: boolean
}

export const PROVIDERS: Record<ProviderId, Provider> = {
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    keyEnv: 'GEMINI_API_KEY',
    modelEnv: 'GEMINI_MODEL',
    defaultModel: DEFAULT_GEMINI_MODEL,
    readsPdf: true,
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    keyEnv: 'GROQ_API_KEY',
    modelEnv: 'GROQ_MODEL',
    // Supports strict structured outputs (console.groq.com/docs/structured-outputs).
    defaultModel: 'openai/gpt-oss-120b',
    readsPdf: false,
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    keyEnv: 'OPENROUTER_API_KEY',
    modelEnv: 'OPENROUTER_MODEL',
    // Routes to a free model (openrouter.ai/docs/faq).
    defaultModel: 'openrouter/free',
    // Through its file-parser plugin (the free cloudflare-ai engine).
    readsPdf: true,
  },
  cerebras: {
    id: 'cerebras',
    label: 'Cerebras',
    keyEnv: 'CEREBRAS_API_KEY',
    modelEnv: 'CEREBRAS_MODEL',
    defaultModel: 'gpt-oss-120b',
    readsPdf: false,
  },
  anthropic: {
    id: 'anthropic',
    label: 'Claude',
    keyEnv: 'ANTHROPIC_API_KEY',
    modelEnv: 'CLAUDE_MODEL',
    defaultModel: DEFAULT_CLAUDE_MODEL,
    readsPdf: true,
  },
}

/** Free tiers first, paid last. For a scan (no text): the ones that read the PDF itself. */
export const DEFAULT_ORDER: ProviderId[] = ['gemini', 'groq', 'openrouter', 'cerebras', 'anthropic']

/**
 * When the worksheet has text: Groq first. Measured on a 2-page grade 5 worksheet (2026-12-10):
 * Groq about 3 s, Gemini 20-40 s, for questions of the same quality.
 */
export const TEXT_ORDER: ProviderId[] = ['groq', 'gemini', 'openrouter', 'cerebras', 'anthropic']

/** Below each free tier's daily limit (Groq about 1,000 a day; OpenRouter 50 without credits). */
export const DEFAULT_CAPS = 'groq=900,openrouter=45'

export type Env = (name: string) => string | undefined

export type ChainEntry = {
  provider: Provider
  apiKey: string
  model: string
  /** Gemini only: the lighter model to retry with when the main one is overloaded. */
  fallbackModel?: string
}

/**
 * The providers to try, in order: those with a key, that can read this worksheet. `preferPdf` (the
 * text lost its layout, see layoutLost()) puts the ones that read the PDF itself first.
 */
export function providerChain(env: Env, hasText: boolean, preferPdf = false): ChainEntry[] {
  // The text first when it's trustworthy; the PDF readers first when the text lost its layout.
  const order = (
    env('DRAFT_PROVIDERS') || (hasText && !preferPdf ? TEXT_ORDER : DEFAULT_ORDER).join(',')
  )
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderId => Object.hasOwn(PROVIDERS, s))
  const seen = new Set<ProviderId>()
  const chain: ChainEntry[] = []
  for (const id of order) {
    if (seen.has(id)) continue
    seen.add(id)
    const provider = PROVIDERS[id]
    const apiKey = env(provider.keyEnv)?.trim()
    if (!apiKey) continue
    if (!provider.readsPdf && !hasText) continue
    chain.push({
      provider,
      apiKey,
      model: env(provider.modelEnv)?.trim() || provider.defaultModel,
      ...(id === 'gemini'
        ? { fallbackModel: env('GEMINI_FALLBACK_MODEL')?.trim() ?? DEFAULT_GEMINI_FALLBACK }
        : {}),
    })
  }
  return chain
}

/** Every provider that has a key, whatever the worksheet (to tell "no text" from "no keys"). */
export function configured(env: Env): ProviderId[] {
  return DEFAULT_ORDER.filter((id) => env(PROVIDERS[id].keyEnv)?.trim())
}

/** "groq=900,openrouter=45" -> caps per provider (a missing or bad entry means no cap). */
export function dailyCaps(value: string | undefined): Partial<Record<ProviderId, number>> {
  const caps: Partial<Record<ProviderId, number>> = {}
  for (const part of (value ?? DEFAULT_CAPS).split(',')) {
    const [id, n] = part.split('=').map((s) => s.trim().toLowerCase())
    const cap = Number(n)
    if (Object.hasOwn(PROVIDERS, id) && Number.isInteger(cap) && cap >= 0) {
      caps[id as ProviderId] = cap
    }
  }
  return caps
}

export type DraftInput = {
  system: string
  /** The user turn that goes with the PDF. */
  pdfRequest: string
  /** The user turn with the worksheet's text in it, for text-only providers ('' when none). */
  textRequest: string
  pdfBase64: string
  schema: unknown
  maxTokens: number
  budgetMs: number
  retryRateLimit: boolean
  fetchFn?: typeof fetch
}

const CHAT_URLS = {
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  cerebras: 'https://api.cerebras.ai/v1/chat/completions',
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
}

/** One provider, one call. */
export function callProvider(entry: ChainEntry, input: DraftInput): Promise<DraftResult> {
  const { provider, apiKey, model } = entry
  const common = {
    apiKey,
    model,
    system: input.system,
    schema: input.schema,
    budgetMs: input.budgetMs,
    retryRateLimit: input.retryRateLimit,
    fetchFn: input.fetchFn,
  }
  switch (provider.id) {
    case 'gemini':
      return draftWithGemini({
        ...common,
        prompt: input.pdfRequest,
        pdfBase64: input.pdfBase64,
        fallbackModel: entry.fallbackModel,
        // Gemini counts its (low) thinking in this limit too.
        maxOutputTokens: input.maxTokens + 2048,
      })
    case 'anthropic':
      return draftWithClaude({
        ...common,
        user: input.pdfRequest,
        pdfBase64: input.pdfBase64,
        maxTokens: input.maxTokens,
      })
    case 'openrouter': {
      // The text when there is some (cheaper and faster); otherwise the PDF through the free parser.
      const useText = input.textRequest !== ''
      return draftWithChat(
        {
          ...common,
          url: CHAT_URLS.openrouter,
          user: useText ? input.textRequest : input.pdfRequest,
          pdfBase64: useText ? undefined : input.pdfBase64,
          strict: false,
          maxTokens: input.maxTokens,
          extra: useText
            ? undefined
            : { plugins: [{ id: 'file-parser', pdf: { engine: 'cloudflare-ai' } }] },
          headers: { 'X-Title': 'Koral' },
        },
        provider.label,
      )
    }
    case 'groq':
    case 'cerebras':
      return draftWithChat(
        {
          ...common,
          url: CHAT_URLS[provider.id],
          user: input.textRequest,
          strict: true,
          // Groq's free tier refuses a request whose prompt plus maximum is over 8,000 tokens a
          // minute: keep the maximum under that (the worksheet text and prompt are about 2,000).
          maxTokens: provider.id === 'groq' ? Math.min(input.maxTokens, 5000) : input.maxTokens,
          // gpt-oss models reason before answering; reading a worksheet needs little of it.
          extra: /gpt-oss/.test(model) ? { reasoning_effort: 'low' } : undefined,
        },
        provider.label,
      )
  }
}
