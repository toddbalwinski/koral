import { supabase } from '@/lib/supabase'

/** Today's review for one game: the questions due, by id. */
export type ReviewGroup = { gameId: string; title: string; questionIds: string[] }

/** Points paid per right review, and the most a day (mirrors finish_review). */
export const REVIEW_COINS = 5
export const REVIEW_COINS_PER_DAY = 25

/**
 * Up to 5 questions the student missed before that are due again today (1, 3, 7 and 14 days
 * after a miss), grouped by game in the order the server gives them.
 */
export async function todaysReview(): Promise<ReviewGroup[]> {
  const { data, error } = await supabase.rpc('todays_review')
  if (error) throw error
  return groupReview(data)
}

/** Rows from todays_review() grouped by game, keeping their order. */
export function groupReview(
  rows: readonly { game_id: string; game_title: string; question_id: string }[],
): ReviewGroup[] {
  const groups: ReviewGroup[] = []
  for (const row of rows) {
    let group = groups.find((g) => g.gameId === row.game_id)
    if (!group) {
      group = { gameId: row.game_id, title: row.game_title, questionIds: [] }
      groups.push(group)
    }
    group.questionIds.push(row.question_id)
  }
  return groups
}

/** Counts a finished practice round as a review; returns the coins it paid. */
export async function finishReview(sessionId: string): Promise<number> {
  const { data, error } = await supabase.rpc('finish_review', { session_id: sessionId })
  if (error) throw error
  return data
}
