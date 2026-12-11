// What the end-of-level screen shows (context/game-design.md §7): what the student got right
// first, then stars, "New best!", what to practice, and coins last. No upsell.
import { COINS_PER_NEW_RIGHT, COINS_PER_STAR_LEVEL } from '@/lib/coins'

export type EndScreenResult = {
  score: number
  total: number
  /** Questions in the game; endless plays answer more than this. */
  questions: number
  endless: boolean
  practice: boolean
  /** A daily review (a practice round that pays coins for right answers). */
  review?: boolean
  /** False for teacher previews. */
  saved: boolean
  /** From the server (or computed locally for previews); null for practice plays. */
  stars: number | null
  /** Prompts of the questions answered wrong, in order. */
  missedPrompts: string[]
  /** Points, for games scored by points (speed bonus, Reef Runner). */
  points?: number
}

/** The student's best earlier play of this game, or null when this is their first. */
export type PreviousBest = { stars: number; score: number; points?: number } | null

export type EndScreenModel = {
  headline: string
  /** 0-3, or null to hide the stars (practice). */
  stars: number | null
  newBest: boolean
  /** Points to show, or null for games scored by right answers. */
  points: number | null
  /** Up to 5 missed prompts and how many more there are, or null when nothing was missed. */
  practice: { prompts: string[]; more: number } | null
  /** Coins this play earned, or null when none (never "you could have earned"). */
  coins: { amount: number; reason: string } | null
  /** The main button: practice the missed questions, or Done. */
  primary: 'practice' | 'done'
  note: string | null
}

const MAX_PROMPTS = 5

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : `${n} ${many}`
}

/**
 * Why the coins were paid, worked back from the amount and the stars (finish_play pays 10 per
 * new right answer and 5 per new star level). Falls back to "for this play".
 */
function coinsReason(coins: number, newStarLevels: number): string {
  const newRight = (coins - COINS_PER_STAR_LEVEL * newStarLevels) / COINS_PER_NEW_RIGHT
  if (!Number.isInteger(newRight) || newRight < 0) return 'for this play'
  const parts: string[] = []
  if (newRight > 0) parts.push(plural(newRight, '1 new right answer', 'new right answers'))
  if (newStarLevels > 0) parts.push(plural(newStarLevels, 'a new star', 'new stars'))
  return `for ${parts.join(' and ')}`
}

export function endScreenModel(
  result: EndScreenResult,
  previousBest: PreviousBest,
  coinsAwarded: number | null,
): EndScreenModel {
  const { score, total, practice } = result
  const headline = result.review
    ? `Review done! You got ${score} of ${total} right`
    : practice
      ? `Practice done! You got ${score} of ${total} right`
      : result.endless
        ? `You got ${score} right before your lives ran out`
        : `You got ${score} of ${total} right`
  const stars = practice ? null : result.stars
  const newBest =
    !practice &&
    previousBest !== null &&
    ((stars ?? 0) > previousBest.stars ||
      score > previousBest.score ||
      (result.points !== undefined &&
        previousBest.points !== undefined &&
        result.points > previousBest.points))
  const missed = result.missedPrompts
  const practiceList =
    !practice && missed.length > 0
      ? { prompts: missed.slice(0, MAX_PROMPTS), more: Math.max(0, missed.length - MAX_PROMPTS) }
      : null
  const newStarLevels = Math.max(0, (stars ?? 0) - (previousBest?.stars ?? 0))
  const coins =
    (!practice || result.review) && result.saved && coinsAwarded !== null && coinsAwarded > 0
      ? {
          amount: coinsAwarded,
          reason: result.review ? 'for reviewing' : coinsReason(coinsAwarded, newStarLevels),
        }
      : null
  return {
    headline,
    stars,
    newBest,
    points: result.points ?? null,
    practice: practiceList,
    coins,
    primary: practiceList ? 'practice' : 'done',
    note: result.saved ? null : 'Preview: nothing is saved.',
  }
}

type PromptQuestion = { id: string; prompt: string }

/** The prompts of the missed questions, in the order they were missed ('' if one is gone). */
export function missedPrompts(questions: readonly PromptQuestion[], missed: readonly string[]) {
  return missed.map((id) => questions.find((q) => q.id === id)?.prompt ?? '')
}

/** Prompt -> why the right answer is right, for each missed question that has a reason. */
export function missedExplanations(
  questions: readonly PromptQuestion[],
  missed: readonly string[],
  explanations: Readonly<Record<string, string>>,
): Record<string, string> {
  return Object.fromEntries(
    missed.flatMap((id) => {
      const prompt = questions.find((q) => q.id === id)?.prompt
      return prompt && explanations[id] ? [[prompt, explanations[id]]] : []
    }),
  )
}
