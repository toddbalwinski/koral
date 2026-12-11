// Worksheet PDF -> draft questions for one game, for the question builder.
// Deploy:  supabase functions deploy draft-questions
// Secrets: at least one provider key (never a VITE_* variable); see providers.ts for the list,
//          e.g. supabase secrets set GEMINI_API_KEY=... GROQ_API_KEY=... OPENROUTER_API_KEY=...
// The prompt, the JSON schema and the question kinds come from the game's profile
// (../_shared/drafting.ts). The browser turns the reply into questions with the same rules and the
// teacher reviews them before saving; nothing here reaches students.
import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  draftInstructions,
  draftMaxTokens,
  draftRequest,
  draftSchema,
  layoutLost,
} from '../_shared/drafting.ts'
import { draftWithChain } from './chain.ts'
import type { ChainResult } from './chain.ts'
import { configured, dailyCaps, providerChain } from './providers.ts'
import type { ChainEntry } from './providers.ts'
import { readRequest } from './request.ts'
import type { Body, DraftRequest } from './request.ts'
import { MESSAGES } from './result.ts'
import { callLogger, callsToday } from './usage.ts'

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

type Env = (name: string) => string | undefined

/**
 * The providers to try for this worksheet, or the error reply when none can: no key at all, or
 * only text-only providers for a PDF without text (a scan).
 */
function chooseProviders(env: Env, request: DraftRequest): ChainEntry[] | Response {
  const chain = providerChain(env, request.hasText, request.hasText && layoutLost(request.text))
  if (chain.length > 0) return chain
  if (configured(env).length === 0) {
    console.error('draft-questions: no provider key is set (see providers.ts)')
    return reply({ error: MESSAGES.notSetUp }, 503)
  }
  return reply({ error: MESSAGES.noText }, 422)
}

/** The draft for the browser, which turns it into questions with the same rules. */
function draftReply(
  result: Extract<ChainResult, { ok: true }>,
  count: number,
  leftToday: unknown,
): Response {
  const { reply: draft, entry } = result
  return reply({
    title: draft.title,
    subject: draft.subject,
    notes: draft.notes,
    questions: draft.questions.slice(0, count),
    provider: entry.provider.label,
    leftToday,
  })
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
  const request = readRequest(body)
  if ('error' in request) return reply(request, 400)

  // Before the claim, so a missing secret doesn't use up a teacher's daily allowance.
  const env: Env = (name) => Deno.env.get(name)
  const chain = chooseProviders(env, request)
  if (chain instanceof Response) return chain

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

  const { count, hasText, profile } = request
  const result = await draftWithChain({
    chain,
    caps: dailyCaps(env('DRAFT_DAILY_CAPS')),
    usedToday: await callsToday(admin),
    input: {
      system: draftInstructions(profile, request.gradeLevel, count),
      pdfRequest: draftRequest(count),
      textRequest: hasText ? draftRequest(count, request.text) : '',
      pdfBase64: request.pdfBase64,
      schema: draftSchema(profile),
      maxTokens: draftMaxTokens(count),
    },
    log: callLogger(admin, request.template),
  })

  if (!result.ok) return giveBack({ error: result.error }, result.status)
  // Done: the teacher may start the next draft (claims wait while one is running).
  const finished = await admin.rpc('finish_worksheet_draft', { teacher: teacherId })
  if (finished.error)
    console.error('draft-questions: could not mark the draft finished', finished.error)
  return draftReply(result, count, claim.data)
})
