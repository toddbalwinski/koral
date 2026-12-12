// Worksheet PDF to draft questions for one game, through the draft-questions edge function
// (supabase/functions/draft-questions). The rules for each game (question kinds, answer length) live
// in one file the function shares (supabase/functions/_shared/drafting.ts): the function puts them in
// the prompt and the schema, and this module checks the reply against the same rules, turns each
// item into a QuestionSet question, and the teacher reviews them in the builder before saving.
import {
  DRAFT_LIMITS,
  parseDraftReply,
  profileFor,
  sameValue,
} from '../../supabase/functions/_shared/drafting.ts'
import type {
  DraftItem,
  DraftReply,
  GameProfile,
} from '../../supabase/functions/_shared/drafting.ts'
import { asSubject } from '@/lib/labels'
import type { Subject } from '@/lib/labels'
import { BLANK, LIMITS, TRUE_FALSE_CHOICES } from '@/lib/questionSet'
import { draftQuestionFrom, questionNeeds } from '@/lib/questionSetDraft'
import type { DraftQuestion } from '@/lib/questionSetDraft'
import { supabase } from '@/lib/supabase'
import type { Question } from '@/lib/types'

export { profileFor }
export type { DraftItem, GameProfile }

export type WorksheetDraft = {
  questions: DraftQuestion[]
  /** Questions to look at before saving (the model wasn't sure, or an answer is long for the game). */
  checks: { prompt: string; check: string }[]
  /** Items that couldn't become questions, by their number in the draft. */
  skipped: { row: number; reason: string }[]
  /** Suggestions for the set, used when the teacher hasn't filled them in. */
  title: string
  subject: Subject | null
  notes: string
  /** Which AI wrote it ("Gemini"), or null. */
  provider: string | null
  leftToday: number | null
}

/** How long the app waits for a draft: the function gives up a little sooner (it tries ~95 s). */
export const DRAFT_TIMEOUT_MS = 110_000

export const WORKSHEET_MAX_BYTES = 10 * 1024 * 1024
export const WORKSHEET_TYPE = 'application/pdf'

/**
 * Trimmed, non-blank, each once. Typed answers are graded ignoring case, so they compare that way;
 * choices compare exactly (a capitalization question's choices differ only in their capitals).
 */
const unique = (values: readonly string[], key: (v: string) => string = (v) => v.toLowerCase()) => {
  const seen = new Set<string>()
  return values
    .map((v) => v.trim())
    .filter((v) => {
      if (!v || seen.has(key(v))) return false
      seen.add(key(v))
      return true
    })
}
const exact = (v: string) => v

/**
 * One drafted item as a QuestionSet question, or why it can't be one. `at` places the right
 * answer among the choices (varied by item, so it isn't always first).
 */
export function draftItemQuestion(
  item: DraftItem,
  profile: GameProfile,
  at: number,
): Question | string {
  if (!profile.kinds.includes(item.kind))
    return `${profile.name} doesn't play this kind of question.`
  // A gap is ___ (any run of underscores: models sometimes write __ or ____).
  const prompt = item.prompt.trim().replace(/_{2,}/g, BLANK)
  const answer = item.answer.trim()
  const extras = {
    ...(item.explanation.trim()
      ? { explanation: item.explanation.trim().slice(0, LIMITS.explanation) }
      : {}),
    ...(item.topic.trim() ? { topic: item.topic.trim().slice(0, LIMITS.topic) } : {}),
  }
  const base = { id: crypto.randomUUID(), prompt, ...extras }
  switch (item.kind) {
    case 'truefalse': {
      if (!/^(true|false)$/i.test(answer)) return 'A true/false answer must be True or False.'
      return {
        ...base,
        choices: [...TRUE_FALSE_CHOICES],
        answerIndex: /^true$/i.test(answer) ? 0 : 1,
      }
    }
    case 'choice':
    case 'blank': {
      if (item.kind === 'blank' && !prompt.includes(BLANK)) {
        return `A word-bank question needs ${BLANK} where the word goes.`
      }
      const wrong = unique(item.wrong, exact)
        .filter((w) => w !== answer)
        .slice(0, profile.choices.max - 1)
      if (wrong.length === 0) return 'It needs at least one wrong answer.'
      const choices = [...wrong]
      const index = at % (wrong.length + 1)
      choices.splice(index, 0, answer)
      return {
        ...base,
        ...(item.kind === 'blank' ? { type: 'blank' } : {}),
        choices,
        answerIndex: index,
      }
    }
    case 'text':
      return {
        ...base,
        type: 'text',
        answers: unique([answer, ...item.also]).slice(0, DRAFT_LIMITS.textAnswers),
      }
    case 'number':
      return { ...base, type: 'number', answer }
    case 'multi': {
      const right = unique([answer, ...item.also], exact)
      const rightKeys = new Set(right)
      const wrong = unique(item.wrong, exact).filter((w) => !rightKeys.has(w))
      const all = [...right, ...wrong].slice(0, LIMITS.maxChoices)
      // Rotate so the right choices aren't always first.
      const shift = at % all.length
      const choices = [...all.slice(shift), ...all.slice(0, shift)]
      const answerIndexes = choices.map((c, i) => (rightKeys.has(c) ? i : -1)).filter((i) => i >= 0)
      return { ...base, type: 'multi', choices, answerIndexes }
    }
    case 'order':
      return { ...base, type: 'order', items: unique(item.items).slice(0, DRAFT_LIMITS.items) }
    case 'match':
      return {
        ...base,
        type: 'match',
        pairs: item.pairs
          .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
          .filter((p) => p.left && p.right)
          .slice(0, DRAFT_LIMITS.pairs),
      }
    default:
      return 'Unknown kind of question.'
  }
}

/**
 * Believable wrong numbers near a whole-number answer (one more, one less, ten more...), none equal
 * to `avoid`. Null for anything but a whole number or a one-decimal number.
 */
export function nearbyNumbers(
  answer: string,
  count: number,
  avoid: readonly string[] = [],
): string[] | null {
  const text = answer.trim()
  const whole = /^\d+$/.test(text)
  const tenths = /^\d+\.\d$/.test(text)
  if (!whole && !tenths) return null
  const value = Number(text)
  const steps = whole ? [1, -1, 10, -10, 2, -2, 100, -100] : [0.1, -0.1, 1, -1, 0.2, -0.2]
  const taken = new Set([text, ...avoid.map((a) => a.trim())])
  const out: string[] = []
  for (const step of steps) {
    const next = value + step
    if (next < 0) continue
    const label = whole ? String(next) : next.toFixed(1)
    if (taken.has(label)) continue
    taken.add(label)
    out.push(label)
    if (out.length === count) break
  }
  return out
}

/** The answers a question shows, to check they fit the game. */
function shownAnswers(q: Question): string[] {
  switch (q.type) {
    case 'text':
      return q.answers
    case 'number':
      return [q.answer]
    case 'order':
      return q.items
    case 'match':
      return q.pairs.flatMap((p) => [p.left, p.right])
    default:
      return q.choices
  }
}

/** The function's reply as draft questions for the builder, checked against the game's rules (pure; tested). */
export function worksheetDrafts(
  reply: DraftReply,
  profile: GameProfile,
): Omit<WorksheetDraft, 'provider' | 'leftToday'> {
  const questions: DraftQuestion[] = []
  const checks: WorksheetDraft['checks'] = []
  const skipped: WorksheetDraft['skipped'] = []
  reply.questions.forEach((raw, i) => {
    const row = i + 1
    // A "wrong" choice with the same value as a right one is really right (math worksheets:
    // 4 × (50 - 7) is 172 too): leave it out, and say so.
    const rights = raw.kind === 'multi' ? [raw.answer, ...raw.also] : [raw.answer]
    // Not when the form matters: in "simplest form", 10/4 is wrong even though it equals 5/2.
    const formMatters = /simplest|lowest terms|simplif/i.test(raw.prompt)
    const alsoRight = formMatters
      ? []
      : raw.wrong.filter((w) => rights.some((r) => sameValue(w, r)))
    let item = alsoRight.length
      ? { ...raw, wrong: raw.wrong.filter((w) => !alsoRight.includes(w)) }
      : raw
    // Arcade games need answers to pick from. A typed number (an older function, or a model that
    // ignored the kinds) becomes multiple choice, and a numeric question with too few choices for the
    // game (Puffer Launch has 4 castles) gets more, both made up from nearby numbers and flagged.
    let madeUp: string[] = []
    const wantWrong = profile.choices.max - 1
    if (
      item.kind === 'number' &&
      !profile.kinds.includes('number') &&
      profile.kinds.includes('choice')
    ) {
      madeUp = nearbyNumbers(item.answer, wantWrong) ?? []
      if (madeUp.length) item = { ...item, kind: 'choice', wrong: madeUp }
    } else if (
      (item.kind === 'choice' || item.kind === 'blank') &&
      item.wrong.length < profile.choices.min - 1
    ) {
      madeUp =
        nearbyNumbers(item.answer, profile.choices.min - 1 - item.wrong.length, item.wrong) ?? []
      if (madeUp.length) item = { ...item, wrong: [...item.wrong, ...madeUp] }
    }
    const question = draftItemQuestion(item, profile, i)
    if (typeof question === 'string') {
      const allRight = alsoRight.length > 0 && item.wrong.length === 0
      skipped.push({ row, reason: allRight ? 'Every “wrong” answer was also right.' : question })
      return
    }
    const draft: DraftQuestion = { ...draftQuestionFrom(question), aiDrafted: true }
    // The builder's own checks (blanks, limits, a right answer marked).
    const need = questionNeeds(draft)
    if (need) {
      skipped.push({ row, reason: need })
      return
    }
    questions.push(draft)
    if (item.check.trim()) checks.push({ prompt: question.prompt, check: item.check.trim() })
    if (madeUp.length) {
      checks.push({
        prompt: question.prompt,
        check: `wrong answers added by Koral (${madeUp.join(', ')}): make sure they're wrong`,
      })
    }
    if (alsoRight.length) {
      checks.push({
        prompt: question.prompt,
        check: `left out “${alsoRight.join('”, “')}”: ${alsoRight.length === 1 ? 'it is' : 'they are'} also right`,
      })
    }
    const long = shownAnswers(question).filter((a) => a.length > profile.maxAnswer)
    if (long.length > 0) {
      checks.push({
        prompt: question.prompt,
        check: `“${long[0]}” is long for ${profile.name} (best under ${profile.maxAnswer} letters)`,
      })
    }
  })
  return {
    questions,
    checks,
    skipped,
    title: reply.title.trim().slice(0, LIMITS.title),
    subject: asSubject(reply.subject),
    notes: reply.notes.trim(),
  }
}

/**
 * The worksheet's text, read in the browser (so providers that only take text can help, and the
 * edge function doesn't spend its CPU time on it). '' when it can't be read (a scan, or a damaged
 * file): providers that read the PDF itself still can.
 */
export async function worksheetText(file: Blob): Promise<string> {
  try {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()))
    try {
      const { text } = await extractText(pdf, { mergePages: true })
      return text
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, DRAFT_LIMITS.text)
    } finally {
      await pdf.loadingTask.destroy()
    }
  } catch {
    return ''
  }
}

function base64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/** Where a draft is: reading the PDF here, the AI writing questions, then checking its reply. */
export type DraftStage = 'reading' | 'drafting' | 'checking'

export const DRAFT_STAGE_LABELS: Record<DraftStage, string> = {
  reading: 'Reading the worksheet',
  drafting: 'Writing questions',
  checking: 'Checking the answers',
}

export type DraftInput = {
  file: File
  gradeLevel: number
  count: number
  template: string | null
}

/**
 * Sends a worksheet PDF (and its text) to the function and returns draft questions for `template`
 * (a game template id, or null for any game). Throws with a message for the teacher.
 * `onStage` hears each stage as it starts, for the progress bar.
 */
export async function draftFromWorksheet(
  input: DraftInput,
  onStage: (stage: DraftStage) => void = () => {},
): Promise<WorksheetDraft> {
  onStage('reading')
  const [data64, text] = await Promise.all([base64(input.file), worksheetText(input.file)])
  onStage('drafting')
  const body = {
    gradeLevel: input.gradeLevel,
    count: input.count,
    template: input.template,
    text,
    file: { data: data64, mediaType: WORKSHEET_TYPE },
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          new Error('This is taking too long. Try again in a minute, or ask for fewer questions.'),
        ),
      DRAFT_TIMEOUT_MS,
    )
  })
  const { data, error } = await Promise.race([
    supabase.functions.invoke('draft-questions', { body }),
    timedOut,
  ]).finally(() => clearTimeout(timer))
  if (error) {
    // The function replies { error } with a status; supabase-js keeps the response in `context`.
    const message = await (error as { context?: Response }).context
      ?.json()
      .then((j: { error?: string }) => j.error)
      .catch(() => undefined)
    throw new Error(message ?? "We couldn't draft questions right now. Try again in a minute.")
  }
  onStage('checking')
  const raw = (data ?? {}) as { provider?: unknown; leftToday?: unknown }
  const reply = parseDraftReply(JSON.stringify(data ?? {}))
  if (!reply) throw new Error('The draft came back incomplete. Try fewer questions.')
  return {
    ...worksheetDrafts(reply, profileFor(input.template)),
    provider: typeof raw.provider === 'string' ? raw.provider : null,
    leftToday: typeof raw.leftToday === 'number' ? raw.leftToday : null,
  }
}

/** What a teacher may draft now (worksheet_draft_allowance() in SQL, which holds the limits). */
export type DraftAllowance = {
  allowed: boolean
  /** Why not: today's or this hour's limit, a draft still running, or the site is busy. */
  reason: 'day' | 'hour' | 'running' | 'busy' | null
  /** Seconds until it may (0 when allowed). */
  retryAfter: number
  leftToday: number
  dailyLimit: number
  leftThisHour: number
  hourlyLimit: number
}

/** The calling teacher's allowance, or null when it can't be read (the claim still decides). */
export async function draftAllowance(): Promise<DraftAllowance | null> {
  const { data, error } = await supabase.rpc('worksheet_draft_allowance')
  if (error || !data || typeof data !== 'object' || Array.isArray(data)) return null
  const a = data as Record<string, unknown>
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  const reason = ['day', 'hour', 'running', 'busy'].includes(a.reason as string)
    ? (a.reason as DraftAllowance['reason'])
    : null
  return {
    allowed: a.allowed === true,
    reason,
    retryAfter: num(a.retryAfter),
    leftToday: num(a.leftToday),
    dailyLimit: num(a.dailyLimit),
    leftThisHour: num(a.leftThisHour),
    hourlyLimit: num(a.hourlyLimit),
  }
}

/** A sentence for a teacher who can't draft right now. */
export function allowanceMessage(a: DraftAllowance): string | null {
  if (a.allowed) return null
  const wait = waitWords(a.retryAfter)
  switch (a.reason) {
    case 'day':
      return `You've used today's ${a.dailyLimit} worksheet drafts. Try again in ${wait}.`
    case 'hour':
      return `You can draft ${a.hourlyLimit} worksheets an hour. Try again in ${wait}.`
    case 'running':
      return 'Your last worksheet is still being drafted. Try again when it finishes.'
    case 'busy':
      return 'Lots of teachers are drafting right now. Try again in a minute.'
    default:
      return null
  }
}

/** "a minute", "about 12 minutes", "about 3 hours" (mirrors wait_words() in SQL). */
export function waitWords(seconds: number): string {
  if (seconds <= 60) return 'a minute'
  if (seconds < 3600) return `about ${Math.ceil(seconds / 60)} minutes`
  if (seconds < 5400) return 'about an hour'
  return `about ${Math.round(seconds / 3600)} hours`
}

/**
 * How far along a draft looks, 0-100, for the progress bar. The AI's reply arrives all at once, so
 * the writing stage eases toward 90% (half way after about 8 s, the usual time; slower fallbacks
 * keep creeping) instead of claiming to know.
 */
export function draftProgress(stage: DraftStage | 'done', msInStage: number): number {
  const ease = (ms: number, tau: number) => 1 - Math.exp(-Math.max(ms, 0) / tau)
  switch (stage) {
    case 'reading':
      return Math.round(8 * ease(msInStage, 700))
    case 'drafting':
      return Math.round(8 + 82 * ease(msInStage, 12_000))
    case 'checking':
      return 95
    case 'done':
      return 100
  }
}
