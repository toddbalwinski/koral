// Tests for draft-questions' providers and fallback chain, with stand-in fetches (no keys needed).
// Run: npx deno test --no-config supabase/functions/draft-questions/draft_test.ts
// (Not deployed: only index.ts's imports are bundled.)
import { draftSchema, GAME_PROFILES } from '../_shared/drafting.ts'
import { chooseError, draftWithChain } from './chain.ts'
import type { CallLog } from './chain.ts'
import { draftWithChat } from './openai.ts'
import { callProvider, dailyCaps, PROVIDERS, providerChain } from './providers.ts'
import type { ChainEntry, DraftInput } from './providers.ts'
import { readRequest } from './request.ts'
import { fail, MESSAGES } from './result.ts'
import type { DraftResult } from './result.ts'

function assert(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}
const eq = (a: unknown, b: unknown, message: string) =>
  assert(
    JSON.stringify(a) === JSON.stringify(b),
    `${message}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`,
  )

const reply = JSON.stringify({
  title: 'Plants',
  subject: 'science',
  notes: '',
  questions: [
    {
      kind: 'choice',
      prompt: 'Roots take in?',
      answer: 'water',
      wrong: ['light'],
      also: [],
      items: [],
      pairs: [],
      explanation: '',
      topic: 'Plants',
      difficulty: 1,
      check: '',
    },
  ],
})
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function stub(...responses: Response[]) {
  const calls: { url: string; init: RequestInit }[] = []
  const fetchFn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    const next = responses.shift()
    if (!next) throw new Error('no more responses')
    return next
  }) as unknown as typeof fetch
  return { calls, fetchFn }
}

const entry = (id: keyof typeof PROVIDERS): ChainEntry => ({
  provider: PROVIDERS[id],
  apiKey: `${id}-key`,
  model: PROVIDERS[id].defaultModel,
})

const input = (fetchFn?: typeof fetch): DraftInput => ({
  system: 'SYS',
  pdfRequest: 'Write up to 3 questions.',
  textRequest: 'TEXT REQUEST',
  pdfBase64: 'UERG',
  schema: draftSchema(GAME_PROFILES['fish-catch']),
  maxTokens: 16000,
  budgetMs: 30_000,
  retryRateLimit: false,
  fetchFn,
})

Deno.test(
  'the chain lists providers with keys, in order, and only text readers when there is text',
  () => {
    const env = (keys: Record<string, string>) => (name: string) => keys[name]
    const all = {
      GEMINI_API_KEY: 'g',
      GROQ_API_KEY: 'q',
      OPENROUTER_API_KEY: 'o',
      ANTHROPIC_API_KEY: 'a',
    }
    eq(
      providerChain(env(all), true).map((e) => e.provider.id),
      ['groq', 'gemini', 'openrouter', 'anthropic'],
      'with text: Groq first (fastest)',
    )
    eq(
      providerChain(env(all), false).map((e) => e.provider.id),
      ['gemini', 'openrouter', 'anthropic'],
      'a scan skips text-only providers',
    )
    eq(
      providerChain(env({ ...all, DRAFT_PROVIDERS: 'groq, gemini,groq,nope' }), true).map(
        (e) => e.provider.id,
      ),
      ['groq', 'gemini'],
      'DRAFT_PROVIDERS sets the order (duplicates and unknown names ignored)',
    )
    eq(
      providerChain(env({ GROQ_API_KEY: 'q', GROQ_MODEL: 'llama-3.3-70b-versatile' }), true)[0]
        .model,
      'llama-3.3-70b-versatile',
      'a model secret overrides the default',
    )
    eq(providerChain(env({ GEMINI_API_KEY: '  ' }), true), [], 'a blank key counts as none')
  },
)

Deno.test('daily caps parse leniently', () => {
  eq(dailyCaps(undefined), { groq: 900, openrouter: 45 }, 'defaults')
  eq(dailyCaps('gemini=200, groq=0,bad=3,openrouter=x'), { gemini: 200, groq: 0 }, 'custom')
})

Deno.test(
  'the chain falls through busy and unset providers to one that works, logging each call',
  async () => {
    const logs: CallLog[] = []
    const results: Record<string, DraftResult> = {
      gemini: fail(429, MESSAGES.busy, 'Gemini 429'),
      groq: fail(503, MESSAGES.notSetUp, 'Groq 401'),
      openrouter: { ok: true, text: reply, tokens: { input: 10, output: 20 } },
    }
    const asked: string[] = []
    const result = await draftWithChain({
      chain: [entry('gemini'), entry('groq'), entry('openrouter'), entry('anthropic')],
      input: input(),
      caps: {},
      usedToday: {},
      call: (e, i) => {
        asked.push(`${e.provider.id}:${i.retryRateLimit}`)
        return Promise.resolve(results[e.provider.id])
      },
      log: (l) => void logs.push(l),
    })
    assert(result.ok && result.entry.provider.id === 'openrouter', 'OpenRouter wrote the draft')
    eq(
      asked,
      ['gemini:false', 'groq:false', 'openrouter:false'],
      'stops at the first success; only the last provider retries a rate limit',
    )
    eq(
      logs.map((l) => `${l.provider}:${l.outcome}`),
      ['gemini:busy', 'groq:not-set-up', 'openrouter:ok'],
      'every call is logged',
    )
    eq(logs[2].questions, 1, 'the log counts the questions')
  },
)

Deno.test('a provider at its daily cap is skipped; all capped means busy', async () => {
  const asked: string[] = []
  const call = (e: ChainEntry) => {
    asked.push(e.provider.id)
    return Promise.resolve<DraftResult>({
      ok: true,
      text: reply,
      tokens: { input: null, output: null },
    })
  }
  const result = await draftWithChain({
    chain: [entry('openrouter'), entry('gemini')],
    input: input(),
    caps: { openrouter: 45 },
    usedToday: { openrouter: 45 },
    call,
  })
  assert(result.ok && result.entry.provider.id === 'gemini', 'Gemini took over')
  eq(asked, ['gemini'], 'OpenRouter was never asked')
  const capped = await draftWithChain({
    chain: [entry('groq')],
    input: input(),
    caps: { groq: 1 },
    usedToday: { groq: 1 },
    call,
  })
  eq(capped, { ok: false, status: 429, error: MESSAGES.busy }, 'every provider capped')
})

Deno.test(
  'a reply without usable JSON counts as incomplete and the next provider tries',
  async () => {
    const logs: CallLog[] = []
    const texts = ['Sorry, I cannot.', reply]
    const result = await draftWithChain({
      chain: [entry('groq'), entry('cerebras')],
      input: input(),
      caps: {},
      usedToday: {},
      call: () =>
        Promise.resolve({ ok: true, text: texts.shift()!, tokens: { input: null, output: null } }),
      log: (l) => void logs.push(l),
    })
    assert(result.ok && result.entry.provider.id === 'cerebras', 'Cerebras wrote it')
    eq(
      logs.map((l) => l.outcome),
      ['incomplete', 'ok'],
      'outcomes',
    )
  },
)

Deno.test('when every provider fails, the teacher hears the most useful reason', () => {
  const o = (outcome: CallLog['outcome'], r: DraftResult) => ({ outcome, result: r })
  eq(chooseError([]), { status: 502, error: MESSAGES.unreachable }, 'nothing tried')
  eq(
    chooseError([
      o('not-set-up', fail(503, MESSAGES.notSetUp, '')),
      o('busy', fail(429, MESSAGES.busy, '')),
    ]),
    { status: 429, error: MESSAGES.busy },
    'busy wins: try again soon',
  )
  eq(
    chooseError([
      o('not-set-up', fail(503, MESSAGES.notSetUp, '')),
      o('bad-input', fail(422, MESSAGES.badPdf, '')),
    ]),
    { status: 422, error: MESSAGES.badPdf },
    'the worksheet problem beats a setup problem',
  )
  eq(
    chooseError([o('not-set-up', fail(503, MESSAGES.notSetUp, ''))]),
    { status: 503, error: MESSAGES.notSetUp },
    'only setup problems',
  )
})

Deno.test('Groq gets the worksheet text and a strict schema', async () => {
  const { calls, fetchFn } = stub(
    json(200, {
      choices: [{ finish_reason: 'stop', message: { content: reply } }],
      usage: { prompt_tokens: 7, completion_tokens: 9 },
    }),
  )
  const result = await callProvider(entry('groq'), input(fetchFn))
  assert(result.ok, 'ok')
  eq(result.tokens, { input: 7, output: 9 }, 'tokens')
  eq(calls[0].url, 'https://api.groq.com/openai/v1/chat/completions', 'url')
  eq(
    (calls[0].init.headers as Record<string, string>).Authorization,
    'Bearer groq-key',
    'bearer key',
  )
  const body = JSON.parse(calls[0].init.body as string)
  eq(body.model, 'openai/gpt-oss-120b', 'model')
  eq(
    body.messages,
    [
      { role: 'system', content: 'SYS' },
      { role: 'user', content: 'TEXT REQUEST' },
    ],
    'messages carry the text',
  )
  eq(body.response_format.type, 'json_schema', 'structured output')
  eq(body.response_format.json_schema.strict, true, 'strict')
  eq(
    body.response_format.json_schema.schema.properties.questions.items.properties.kind.enum,
    ['choice', 'truefalse', 'blank'],
    "the game's kinds (no typed answers in arcade games)",
  )
})

Deno.test('OpenRouter sends the PDF through the free parser when there is no text', async () => {
  const { calls, fetchFn } = stub(json(200, { choices: [{ message: { content: reply } }] }))
  const result = await callProvider(entry('openrouter'), { ...input(fetchFn), textRequest: '' })
  assert(result.ok, 'ok')
  const body = JSON.parse(calls[0].init.body as string)
  eq(body.model, 'openrouter/free', 'free router')
  eq(
    body.messages[1].content[1],
    {
      type: 'file',
      file: { filename: 'worksheet.pdf', file_data: 'data:application/pdf;base64,UERG' },
    },
    'the PDF as a file part',
  )
  eq(
    body.plugins,
    [{ id: 'file-parser', pdf: { engine: 'cloudflare-ai' } }],
    'the free cloudflare-ai parser',
  )
  eq(body.response_format.json_schema.strict, false, 'not strict (free models vary)')
})

Deno.test('a model that refuses structured outputs is asked again in JSON mode', async () => {
  const { calls, fetchFn } = stub(
    json(400, {
      error: { message: "response_format 'json_schema' is not supported by this model" },
    }),
    json(200, { choices: [{ message: { content: reply } }] }),
  )
  const result = await draftWithChat(
    {
      url: 'https://x/chat',
      apiKey: 'k',
      model: 'm',
      system: 's',
      user: 'u',
      schema: {},
      strict: true,
      maxTokens: 10,
      fetchFn,
      sleep: async () => {},
    },
    'Test',
  )
  assert(result.ok, 'ok after JSON mode')
  eq(
    JSON.parse(calls[1].init.body as string).response_format,
    { type: 'json_object' },
    'second try in JSON mode',
  )
})

Deno.test('chat errors map to teacher messages without retrying client errors', async () => {
  const cases: [number, unknown, number, string][] = [
    [401, { error: { message: 'Invalid API Key' } }, 503, MESSAGES.notSetUp],
    [404, { error: { message: 'model not found' } }, 503, MESSAGES.notSetUp],
    [
      413,
      { error: { message: 'Request too large on tokens per minute (TPM): Limit 8000' } },
      429,
      MESSAGES.busy,
    ],
    [400, { error: { message: 'context length exceeded' } }, 422, MESSAGES.badPdf],
    [429, { error: { message: 'Rate limit reached' } }, 429, MESSAGES.busy],
  ]
  for (const [status, body, want, message] of cases) {
    const { calls, fetchFn } = stub(json(status, body), json(status, body))
    const result = await draftWithChat(
      {
        url: 'https://x/chat',
        apiKey: 'k',
        model: 'm',
        system: 's',
        user: 'u',
        schema: {},
        strict: true,
        maxTokens: 10,
        retryRateLimit: false,
        fetchFn,
        sleep: async () => {},
      },
      'Test',
    )
    assert(
      !result.ok && result.status === want && result.error === message,
      `HTTP ${status} -> ${want}`,
    )
    eq(calls.length, 1, `HTTP ${status} is not retried`)
  }
  const { calls, fetchFn } = stub(
    json(503, {}),
    json(200, { choices: [{ finish_reason: 'length', message: { content: '{' } }] }),
  )
  const cut = await draftWithChat(
    {
      url: 'https://x/chat',
      apiKey: 'k',
      model: 'm',
      system: 's',
      user: 'u',
      schema: {},
      strict: true,
      maxTokens: 10,
      fetchFn,
      sleep: async () => {},
    },
    'Test',
  )
  assert(
    !cut.ok && cut.error === MESSAGES.incomplete && calls.length === 2,
    'a 503 is retried once; a cut-off answer is incomplete',
  )
})

Deno.test(
  'Gemini gets the PDF and the game schema; Claude is only called through its SDK',
  async () => {
    const { calls, fetchFn } = stub(
      json(200, {
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: reply }] } }],
        usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 4 },
      }),
    )
    const result = await callProvider(entry('gemini'), input(fetchFn))
    assert(result.ok, 'ok')
    eq(result.tokens, { input: 3, output: 4 }, 'tokens')
    const body = JSON.parse(calls[0].init.body as string)
    eq(body.contents[0].parts[0].inlineData.data, 'UERG', 'PDF inline')
    eq(
      body.generationConfig.responseJsonSchema.properties.questions.items.properties.kind.enum
        .length,
      3,
      "the game's kinds",
    )
  },
)

Deno.test("Groq keeps under the free tier's tokens a minute and reasons briefly", async () => {
  const { calls, fetchFn } = stub(json(200, { choices: [{ message: { content: reply } }] }))
  await callProvider(entry('groq'), { ...input(fetchFn), maxTokens: 8000 })
  const body = JSON.parse(calls[0].init.body as string)
  eq(body.max_tokens, 5000, 'capped')
  eq(body.reasoning_effort, 'low', 'short reasoning for gpt-oss')
  const llama = stub(json(200, { choices: [{ message: { content: reply } }] }))
  await callProvider({ ...entry('groq'), model: 'llama-3.3-70b-versatile' }, input(llama.fetchFn))
  eq(
    JSON.parse(llama.calls[0].init.body as string).reasoning_effort,
    undefined,
    'no reasoning field for other models',
  )
})

Deno.test('a slow provider hands over in time; the last one gets what is left', async () => {
  let clock = 0
  const budgets: number[] = []
  const result = await draftWithChain({
    chain: [entry('gemini'), entry('groq')],
    input: input(),
    caps: {},
    usedToday: {},
    totalMs: 95_000,
    perProviderMs: 40_000,
    now: () => clock,
    call: (e, i) => {
      budgets.push(i.budgetMs)
      clock += e.provider.id === 'gemini' ? 40_000 : 3_000
      return Promise.resolve(
        e.provider.id === 'gemini'
          ? fail(502, MESSAGES.unreachable, 'Gemini timed out')
          : { ok: true, text: reply, tokens: { input: null, output: null } },
      )
    },
  })
  assert(result.ok && result.entry.provider.id === 'groq', 'Groq answered after Gemini timed out')
  eq(budgets, [40_000, 55_000], 'Gemini capped at 40 s; Groq gets the remaining 55 s')
})

Deno.test("Groq's failed strict JSON is asked again in plain JSON mode", async () => {
  const { calls, fetchFn } = stub(
    json(400, {
      error: {
        message:
          "Failed to generate JSON. Please adjust your prompt. See 'failed_generation' for more details.",
        code: 'json_validate_failed',
      },
    }),
    json(200, { choices: [{ message: { content: reply } }] }),
  )
  const result = await callProvider(entry('groq'), input(fetchFn))
  assert(result.ok, 'ok on the second try')
  eq(JSON.parse(calls[1].init.body as string).response_format, { type: 'json_object' }, 'JSON mode')
})

Deno.test(
  'an overloaded Gemini is retried on the lighter fallback model, not the same one',
  async () => {
    const { calls, fetchFn } = stub(
      json(503, {
        error: { code: 503, message: 'This model is currently experiencing high demand.' },
      }),
      json(200, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: reply }] } }] }),
    )
    const env = (name: string) => (({ GEMINI_API_KEY: 'g' }) as Record<string, string>)[name]
    const [gemini] = providerChain(env, true)
    eq(gemini.fallbackModel, 'gemini-flash-latest', 'default fallback')
    const result = await callProvider(gemini, input(fetchFn))
    assert(result.ok, 'ok on the fallback')
    assert(calls[0].url.includes('/models/gemini-3.5-flash-lite:'), 'first the main model')
    assert(calls[1].url.includes('/models/gemini-flash-latest:'), 'then the fallback')
    const off = providerChain(
      (n) => (({ GEMINI_API_KEY: 'g', GEMINI_FALLBACK_MODEL: '' }) as Record<string, string>)[n],
      true,
    )
    eq(off[0].fallbackModel, '', 'an empty secret turns the fallback off')
  },
)

Deno.test('a worksheet whose text lost its layout goes to the PDF readers first', () => {
  const all = (n: string) =>
    (({ GEMINI_API_KEY: 'g', GROQ_API_KEY: 'q' }) as Record<string, string>)[n]
  eq(
    providerChain(all, true).map((e) => e.provider.id),
    ['groq', 'gemini'],
    'good text: Groq first',
  )
  eq(
    providerChain(all, true, true).map((e) => e.provider.id),
    ['gemini', 'groq'],
    'lost layout: Gemini first, Groq as a fallback',
  )
})

Deno.test('the request is read with defaults, limits and the teacher-facing errors', () => {
  const pdf = { data: 'JVBERi0x', mediaType: 'application/pdf' }
  eq(readRequest({}), { error: 'Add a worksheet PDF.' }, 'no file')
  eq(
    readRequest({ file: { ...pdf, mediaType: 'image/png' } }),
    { error: 'Use a PDF.' },
    'not a PDF',
  )
  eq(
    readRequest({ file: { ...pdf, data: 'x'.repeat(14_000_000) } }),
    { error: 'That file is too big. Keep it under 10 MB.' },
    'over 10 MB',
  )
  const plain = readRequest({ file: pdf })
  assert(!('error' in plain), 'a PDF alone is enough')
  eq(
    [plain.gradeLevel, plain.count, plain.text, plain.hasText, plain.template],
    [4, 10, '', false, null],
    'defaults',
  )
  const full = readRequest({
    file: pdf,
    gradeLevel: 40,
    count: 99,
    text: `  ${'Plants need water. '.repeat(5)}  `,
    template: 'fish-catch',
  })
  assert(!('error' in full), 'a full request reads')
  eq(
    [full.gradeLevel, full.count, full.hasText, full.template],
    [10, 30, true, 'fish-catch'],
    'clamped',
  )
  eq(full.text.startsWith('Plants') && full.text.endsWith('water.'), true, 'text is trimmed')
})
