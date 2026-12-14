// When a student may start a (non-practice) play. Mirrors the checks in start_play().
import { dateInputFromDueAt, dueAtFromDateInput, formatShortDate, pastDayProblem } from './dates'

export interface PlayLimits {
  opens_at: string | null
  closes_at: string | null
  max_attempts: number | null
  /** Set when the teacher archived the game. */
  archived_at?: string | null
}

/** Why a game can't be played right now, as a short label for its card, or null if it can. */
export function playLock(game: PlayLimits, finishedPlays: number, now = new Date()): string | null {
  if (game.archived_at) return 'Put away'
  if (game.opens_at && now < new Date(game.opens_at))
    return `Opens ${formatShortDate(game.opens_at)}`
  if (game.closes_at && now >= new Date(game.closes_at)) return 'Closed'
  if (game.max_attempts !== null && finishedPlays >= game.max_attempts) return 'No tries left'
  return null
}

/** A lock from `playLock`, as a sentence for the student. */
export function lockMessage(lock: string): string {
  if (lock === 'Put away') return 'Your teacher has put this game away.'
  if (lock === 'Closed') return "It's closed. Ask your teacher if you still need to play it."
  if (lock === 'No tries left') return "You've used all your tries. Nice work!"
  return `It ${lock.charAt(0).toLowerCase()}${lock.slice(1)}.`
}

/** "2026-10-30" from <input type="date"> → the start of that day, local time, or null if empty. */
export function opensAtFromDateInput(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  return new Date(year, month - 1, day).toISOString()
}

/** The form's view of a game's limits: two calendar days and a try count, blank for none. */
export type PlayLimitsDraft = { opens: string; closes: string; tries: string }

export const NO_LIMITS: PlayLimitsDraft = { opens: '', closes: '', tries: '' }

export function draftFromLimits(game: PlayLimits): PlayLimitsDraft {
  return {
    opens: dateInputFromDueAt(game.opens_at),
    closes: dateInputFromDueAt(game.closes_at),
    tries: game.max_attempts === null ? '' : String(game.max_attempts),
  }
}

/** Opens at the start of its day, closes at the end of its day (like a due date). */
export function limitsFromDraft(draft: PlayLimitsDraft): PlayLimits {
  return {
    opens_at: opensAtFromDateInput(draft.opens),
    closes_at: dueAtFromDateInput(draft.closes),
    max_attempts: draft.tries ? Number(draft.tries) : null,
  }
}

/** Tries the database accepts (game_instances_max_attempts). */
export const MAX_TRIES = 20

/** What's wrong with the limits as typed, or null. `saved` is the game's limits before editing. */
export function limitsProblem(
  draft: PlayLimitsDraft,
  saved: PlayLimitsDraft = NO_LIMITS,
  now = new Date(),
): string | null {
  const closed = pastDayProblem(draft.closes, 'closing day', saved.closes, now)
  if (closed) return closed
  if (draft.opens && draft.closes && draft.closes < draft.opens) {
    return 'The closing day must be on or after the opening day.'
  }
  const tries = draft.tries.trim()
  if (tries && !(/^\d+$/.test(tries) && Number(tries) >= 1 && Number(tries) <= MAX_TRIES)) {
    return `Tries must be a whole number from 1 to ${MAX_TRIES}, or blank for no limit.`
  }
  return null
}
