// Worksheet PDF -> draft questions for one game, for the question builder.
// Deploy:  supabase functions deploy draft-questions
// Secrets: at least one provider key (never a VITE_* variable); see providers.ts for the list,
//          e.g. supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... OPENROUTER_API_KEY=...
// The prompt, the JSON schema and the question kinds come from the game's profile
// (../_shared/drafting.ts). The browser turns the reply into questions with the same rules and the
// teacher reviews them before saving; nothing here reaches students.
import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  DRAFT_LIMITS,
  draftInstructions,
  draftMaxTokens,
  draftRequest,
  draftSchema,
  layoutLost,
  profileFor,
} from '../_shared/drafting.ts'
import { draftWithChain } from './chain.ts'
import type { CallLog } from './chain.ts'
import { configured, dailyCaps, PROVIDERS, providerChain } from './providers.ts'
import type { ProviderId } from './providers.ts'
import { MESSAGES } from './result.ts'

const MAX_BYTES = 10 * 1024 * 1024
const MAX_QUESTIONS = 30
/** Less text than this and the PDF is probably a scan: only providers that read the PDF can help. */
const MIN_TEXT = 80

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

type Body = {
  file?: { data: string; mediaType: string }
  /** The worksheet's text, read in the browser (for providers that only take text). */
  text?: unknown
  /** The game the questions are for (a template id); anything else means any game. */
  template?: unknown
  gradeLevel?: number
  count?: number
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405)

  // The caller's own token, so the claim below runs as them (teacher check and daily limit in SQL).
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return reply({ error: 'Sign in first.' }, 401)

  let body: Body
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'That request could not be read.' }, 400)
  }
  // Koral's grades (3-7) with room to grow; anything else would go into the prompt as written.
  const gradeLevel = Number.isInteger(body.gradeLevel)
    ? Math.min(Math.max(body.gradeLevel!, 1), 10)
    : 4
  const count = Math.min(Math.max(Number(body.count) || 10, 1), MAX_QUESTIONS)
  const file = body.file
  if (!file || typeof file.data !== 'string' || !file.data) {
    return reply({ error: 'Add a worksheet PDF.' }, 400)
  }
  if (file.mediaType !== 'application/pdf') {
    return reply({ error: 'Use a PDF.' }, 400)
  }
  if ((file.data.length * 3) / 4 > MAX_BYTES) {
    return reply({ error: 'That file is too big. Keep it under 10 MB.' }, 400)
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, DRAFT_LIMITS.text).trim() : ''
  const hasText = text.length >= MIN_TEXT
  const profile = profileFor(body.template)
  const template = typeof body.template === 'string' ? body.template.slice(0, 40) : null

  // Before the claim, so a missing secret doesn't use up a teacher's daily allowance.
  const env = (name: string) => Deno.env.get(name)
  const chain = providerChain(env, hasText, hasText && layoutLost(text))
  if (chain.length === 0) {
    if (configured(env).length === 0) {
      console.error('draft-questions: no provider key is set (see providers.ts)')
      return reply({ error: MESSAGES.notSetUp }, 503)
    }
    // Only text-only providers have keys, and this PDF has no text (a scan).
    return reply({ error: MESSAGES.noText }, 422)
  }

  // Teachers only, one draft at a time, and hourly, daily and site-wide limits (SQL); a limit is
  // SQLSTATE KR429, answered as 429 so the app can say "try again later" rather than "not allowed".
  const claim = await supabase.rpc('claim_worksheet_draft')
  if (claim.error) {
    return reply({ error: claim.error.message }, claim.error.code === 'KR429' ? 429 : 403)
  }

  // The service role: gives a failed draft back (release_worksheet_draft, service role only, so a
  // teacher can't refund their own drafts) and keeps the ai_calls log, which teachers can't read.
  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )
  const teacherId = auth.user.id
  async function giveBack(body: { error: string }, status: number) {
    const { error } = await admin.rpc('release_worksheet_draft', { teacher: teacherId })
    if (error) console.error('draft-questions: could not give the draft back', error)
    return reply(body, status)
  }

  // Today's calls per provider (UTC), for the daily caps.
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

  const result = await draftWithChain({
    chain,
    caps: dailyCaps(env('DRAFT_DAILY_CAPS')),
    usedToday,
    input: {
      system: draftInstructions(profile, gradeLevel, count),
      pdfRequest: draftRequest(count),
      textRequest: hasText ? draftRequest(count, text) : '',
      pdfBase64: file.data,
      schema: draftSchema(profile),
      maxTokens: draftMaxTokens(count),
    },
    async log(call: CallLog) {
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
    },
  })

  if (!result.ok) return giveBack({ error: result.error }, result.status)
  // Done: the teacher may start the next draft (claims wait while one is running).
  const finished = await admin.rpc('finish_worksheet_draft', { teacher: teacherId })
  if (finished.error)
    console.error('draft-questions: could not mark the draft finished', finished.error)
  const { reply: draft, entry } = result
  return reply({
    title: draft.title,
    subject: draft.subject,
    notes: draft.notes,
    questions: draft.questions.slice(0, count),
    provider: entry.provider.label,
    leftToday: claim.data,
  })
})
