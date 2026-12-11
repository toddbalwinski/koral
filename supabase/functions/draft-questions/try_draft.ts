// Try worksheet drafting with real provider keys on your own machine: the same prompt, schema,
// adapters and fallback chain as the deployed function, without Supabase (nothing is claimed,
// logged or saved). Not deployed: only index.ts's imports are bundled.
//
// Put the keys in a file outside the repo (never commit it), e.g. ~/koral-secrets.env:
//   GEMINI_API_KEY=...
//   GROQ_API_KEY=...
// Then, from the repo root:
//   npx deno run --no-config --node-modules-dir=none --allow-read --allow-env --allow-net \
//     --env-file=$HOME/koral-secrets.env supabase/functions/draft-questions/try_draft.ts \
//     worksheet.pdf [game] [count] [--chain]
// --grade=N sets the class grade (default 4).
// game: a template id (fish-catch, puffer-launch, quiz, ...; default any game). count: default 5.
// By default each provider with a key is tried on its own, so you see that every key works;
// --chain runs them in order with fallback, as the function does.
import { extractText, getDocumentProxy } from 'npm:unpdf@2.2.2'
import {
  draftInstructions,
  draftMaxTokens,
  draftRequest,
  draftSchema,
  layoutLost,
  profileFor,
} from '../_shared/drafting.ts'
import { draftWithChain } from './chain.ts'
import { providerChain } from './providers.ts'

const args = Deno.args.filter((a) => !a.startsWith('--'))
const chainMode = Deno.args.includes('--chain')
const grade = Number(Deno.args.find((a) => a.startsWith('--grade='))?.slice(8)) || 4
const [path, game, countArg] = args
if (!path) {
  console.error('Usage: try_draft.ts worksheet.pdf [game] [count] [--chain]')
  Deno.exit(1)
}
const count = Math.min(Math.max(Number(countArg) || 5, 1), 30)
const bytes = await Deno.readFile(path)

// The worksheet's text, as the browser reads it.
let text = ''
try {
  const pdf = await getDocumentProxy(bytes.slice())
  text = (await extractText(pdf, { mergePages: true })).text.trim()
} catch (error) {
  console.log(`(No text read from the PDF: ${error})`)
}
let binary = ''
for (let i = 0; i < bytes.length; i += 0x8000) {
  binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
}
const pdfBase64 = btoa(binary)

const profile = profileFor(game)
const hasText = text.length >= 80
const chain = providerChain((name) => Deno.env.get(name), hasText, hasText && layoutLost(text))
console.log(`Worksheet: ${path} (${bytes.length} bytes, ${text.length} characters of text)`)
console.log(
  `Game: ${profile.name}; answers up to ${profile.maxAnswer} letters; kinds: ${profile.kinds.join(', ')}`,
)
console.log(
  `Providers with keys: ${chain.map((e) => `${e.provider.label} (${e.model})`).join(', ') || 'none'}`,
)
if (chain.length === 0) {
  console.error(
    hasText
      ? 'No provider key found: check the env file (GEMINI_API_KEY, GROQ_API_KEY, ...).'
      : 'This PDF has no text, and only text-only providers have keys: try Gemini, or a typed worksheet.',
  )
  Deno.exit(1)
}

const input = {
  system: draftInstructions(profile, grade, count),
  pdfRequest: draftRequest(count),
  textRequest: hasText ? draftRequest(count, text) : '',
  pdfBase64,
  schema: draftSchema(profile),
  maxTokens: draftMaxTokens(count),
}

for (const group of chainMode ? [chain] : chain.map((e) => [e])) {
  const name = chainMode ? 'Chain' : group[0].provider.label
  console.log(`\n=== ${name} ===`)
  const result = await draftWithChain({
    chain: group,
    input,
    caps: {},
    usedToday: {},
    log: (call) =>
      console.log(
        `  ${call.provider} ${call.model}: ${call.outcome} (HTTP ${call.httpStatus}, ${call.durationMs} ms` +
          `${call.inputTokens !== null ? `, ${call.inputTokens} in / ${call.outputTokens} out tokens` : ''})` +
          (call.detail ? `\n    ${call.detail}` : ''),
      ),
  })
  if (!result.ok) {
    console.log(`  Teacher would see: ${result.error} (${result.status})`)
    continue
  }
  const { reply, entry } = result
  console.log(
    `  Drafted with ${entry.provider.label}: "${reply.title}" (${reply.subject}), ${reply.questions.length} questions`,
  )
  if (reply.notes) console.log(`  Notes: ${reply.notes}`)
  reply.questions.forEach((q, i) => {
    const answers = [q.answer, ...q.also].filter(Boolean)
    const long = [...answers, ...q.wrong].filter((a) => a.length > profile.maxAnswer)
    console.log(`  ${i + 1}. [${q.kind}] ${q.prompt}`)
    console.log(
      `     right: ${answers.join(' / ') || q.items.join(' > ') || q.pairs.map((p) => `${p.left}=${p.right}`).join(', ')}` +
        (q.wrong.length ? `   wrong: ${q.wrong.join(', ')}` : ''),
    )
    console.log(
      `     topic: ${q.topic || '-'}   difficulty: ${q.difficulty}` +
        (q.check ? `   check: ${q.check}` : '') +
        (long.length ? `   LONG for ${profile.name}: ${long.join(', ')}` : ''),
    )
  })
}
