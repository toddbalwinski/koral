// The ai_calls log (service role only): today's calls per provider for the daily caps, and one
// row per provider call.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { CallLog } from './chain.ts'
import { PROVIDERS } from './providers.ts'
import type { ProviderId } from './providers.ts'

/** Today's calls per provider (UTC), not counting calls that never reached a provider. */
export async function callsToday(
  admin: SupabaseClient,
): Promise<Partial<Record<ProviderId, number>>> {
  const usedToday: Partial<Record<ProviderId, number>> = {}
  const since = new Date()
  since.setUTCHours(0, 0, 0, 0)
  const { data: today, error: todayError } = await admin
    .from('ai_calls')
    .select('provider')
    .gte('created_at', since.toISOString())
    .neq('outcome', 'not-set-up')
    .limit(20_000)
  if (todayError) console.error("draft-questions: could not count today's calls", todayError)
  for (const row of (today ?? []) as { provider: string }[]) {
    if (Object.hasOwn(PROVIDERS, row.provider)) {
      const id = row.provider as ProviderId
      usedToday[id] = (usedToday[id] ?? 0) + 1
    }
  }
  return usedToday
}

/** Logs each provider call (and prints failures) for the game the draft was for. */
export function callLogger(admin: SupabaseClient, template: string | null) {
  return async (call: CallLog) => {
    if (call.outcome !== 'ok') {
      console.error('draft-questions:', call.provider, call.model, call.outcome, call.detail)
    }
    const { error } = await admin.from('ai_calls').insert({
      provider: call.provider,
      model: call.model,
      template,
      outcome: call.outcome,
      http_status: call.httpStatus,
      duration_ms: call.durationMs,
      questions: call.questions,
      input_tokens: call.inputTokens,
      output_tokens: call.outputTokens,
    })
    if (error) console.error('draft-questions: could not log the call', error)
  }
}
