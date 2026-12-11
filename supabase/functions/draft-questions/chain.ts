// Tries the providers in order until one drafts usable questions. A provider at its daily cap is
// skipped; a busy, down or confused one hands over to the next; every call is logged. Database and
// network access come in from index.ts, so this runs in tests with stand-ins.
import { parseDraftReply } from '../_shared/drafting.ts'
import type { DraftReply } from '../_shared/drafting.ts'
import { callProvider } from './providers.ts'
import type { ChainEntry, DraftInput, ProviderId } from './providers.ts'
import { fail, MESSAGES, outcomeOf } from './result.ts'
import type { DraftResult, Outcome } from './result.ts'

export type CallLog = {
  provider: ProviderId
  model: string
  outcome: Outcome
  httpStatus: number | null
  durationMs: number
  questions: number | null
  inputTokens: number | null
  outputTokens: number | null
  detail: string | null
}

export type ChainResult =
  { ok: true; reply: DraftReply; entry: ChainEntry } | { ok: false; status: number; error: string }

export async function draftWithChain(opts: {
  chain: ChainEntry[]
  input: Omit<DraftInput, 'budgetMs' | 'retryRateLimit'>
  caps: Partial<Record<ProviderId, number>>
  usedToday: Partial<Record<ProviderId, number>>
  /** Total time for every attempt (edge functions are stopped after about 150 s; the app waits 110 s). */
  totalMs?: number
  /** The most one provider may take while others are still waiting to try. */
  perProviderMs?: number
  call?: (entry: ChainEntry, input: DraftInput) => Promise<DraftResult>
  log?: (entry: CallLog) => Promise<void> | void
  now?: () => number
}): Promise<ChainResult> {
  const call = opts.call ?? callProvider
  const now = opts.now ?? Date.now
  const deadline = now() + (opts.totalMs ?? 95_000)
  const perProvider = opts.perProviderMs ?? 40_000
  const open = opts.chain.filter((e) => {
    const cap = opts.caps[e.provider.id]
    return cap === undefined || (opts.usedToday[e.provider.id] ?? 0) < cap
  })
  if (opts.chain.length > 0 && open.length === 0) {
    return { ok: false, status: 429, error: MESSAGES.busy }
  }
  const outcomes: { outcome: Outcome; result: DraftResult }[] = []
  for (let i = 0; i < open.length; i++) {
    const entry = open[i]
    const left = deadline - now()
    if (left < 8_000) break
    const last = i === open.length - 1
    const started = now()
    let result = await call(entry, {
      ...opts.input,
      // A slow provider hands over in time for the next one; the last one gets what's left.
      budgetMs: last ? left : Math.min(left, perProvider),
      // The last provider gets one retry after a rate limit; the others hand over at once.
      retryRateLimit: last,
    })
    let reply: DraftReply | null = null
    if (result.ok) {
      reply = parseDraftReply(result.text)
      if (!reply || reply.questions.length === 0) {
        result = fail(
          502,
          MESSAGES.incomplete,
          `${entry.provider.label} answered without questions`,
        )
      }
    }
    const outcome = outcomeOf(result)
    try {
      await opts.log?.({
        provider: entry.provider.id,
        model: entry.model,
        outcome,
        httpStatus: result.ok ? 200 : result.status,
        durationMs: Math.max(0, Math.round(now() - started)),
        questions: reply ? reply.questions.length : null,
        inputTokens: result.ok ? result.tokens.input : null,
        outputTokens: result.ok ? result.tokens.output : null,
        detail: result.ok ? null : result.detail.slice(0, 500),
      })
    } catch {
      // The log is for us; a failed write never costs the teacher their draft.
    }
    if (result.ok && reply) return { ok: true, reply, entry }
    outcomes.push({ outcome, result })
  }
  return { ok: false, ...chooseError(outcomes) }
}

/** What to tell the teacher when every provider failed. */
export function chooseError(outcomes: readonly { outcome: Outcome; result: DraftResult }[]): {
  status: number
  error: string
} {
  if (outcomes.length === 0) return { status: 502, error: MESSAGES.unreachable }
  // A busy provider means "try again soon", the most useful thing to say.
  if (outcomes.some((o) => o.outcome === 'busy')) return { status: 429, error: MESSAGES.busy }
  // Otherwise the most telling failure: what the worksheet itself caused beats setup problems.
  const order: Outcome[] = ['bad-input', 'blocked', 'incomplete', 'failed', 'not-set-up']
  const best = [...outcomes].sort((a, b) => order.indexOf(a.outcome) - order.indexOf(b.outcome))[0]
  const result = best.result
  return result.ok
    ? { status: 502, error: MESSAGES.unreachable }
    : { status: result.status, error: result.error }
}
