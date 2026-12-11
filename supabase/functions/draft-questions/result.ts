// What every provider adapter returns, and the teacher's words for each kind of failure.

/** What the teacher sees for each kind of failure. */
export const MESSAGES = {
  busy: 'The question writer is busy. Try again in a minute.',
  notSetUp: 'Drafting from worksheets is not set up yet.',
  badPdf: "We couldn't open this PDF. Try another file.",
  noText: "We couldn't read the text in this PDF (is it a scan?). Try a typed worksheet.",
  unreadable: "We couldn't read this worksheet. Try another PDF.",
  incomplete: 'The draft came back incomplete. Try fewer questions.',
  unreachable: "We couldn't reach the question writer. Try again in a minute.",
} as const

export type Tokens = { input: number | null; output: number | null }

export type DraftResult =
  | { ok: true; text: string; tokens: Tokens }
  | { ok: false; status: number; error: string; detail: string }

export function fail(status: number, error: string, detail: string): DraftResult {
  return { ok: false, status, error, detail }
}

/** How a call went, for the ai_calls log and for choosing what to tell the teacher. */
export type Outcome =
  'ok' | 'busy' | 'not-set-up' | 'bad-input' | 'blocked' | 'incomplete' | 'failed'

export function outcomeOf(result: DraftResult): Outcome {
  if (result.ok) return 'ok'
  if (result.status === 429) return 'busy'
  if (result.error === MESSAGES.notSetUp) return 'not-set-up'
  if (result.error === MESSAGES.badPdf) return 'bad-input'
  if (result.error === MESSAGES.unreadable) return 'blocked'
  if (result.error === MESSAGES.incomplete) return 'incomplete'
  return 'failed'
}

/** A number of tokens from a usage object, or null. */
export function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
