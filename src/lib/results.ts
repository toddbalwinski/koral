import type { Tables } from '@/lib/database.types'
import type { FinishedPlay, GameInstance } from '@/lib/games'
import { supabase } from '@/lib/supabase'
import type { MultipleChoiceQuestion, QuestionSet } from '@/lib/types'

export type PlayAnswer = Pick<Tables<'play_answers'>, 'session_id' | 'question_id' | 'is_correct'>

// Supabase returns at most 1000 rows per request by default.
const PAGE_SIZE = 1000

/**
 * Graded first-round answers for these plays (RLS limits teachers to their own classes).
 * Later rounds of endless games repeat the questions, so they're left out of accuracy.
 */
export async function listPlayAnswers(sessionIds: string[]): Promise<PlayAnswer[]> {
  if (sessionIds.length === 0) return []
  const rows: PlayAnswer[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('play_answers')
      .select('session_id, question_id, is_correct')
      .in('session_id', sessionIds)
      .eq('round', 0)
      .order('session_id')
      .order('question_id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE_SIZE) return rows
  }
}

/**
 * student id -> whether any of their finished, non-practice plays meets the game's goal
 * (game_goal_status() decides; game-design §9). Teachers get their whole class.
 */
export async function listGoalStatus(gameId: string): Promise<Map<string, boolean>> {
  const { data, error } = await supabase.rpc('game_goal_status', { game_id: gameId })
  if (error) throw error
  return new Map(data.map((row) => [row.student_id, row.goal_met]))
}

/** Average score across plays as a whole percent, or null when there are none. */
export function averagePercent(plays: readonly FinishedPlay[]): number | null {
  if (plays.length === 0) return null
  return Math.round((plays.reduce((sum, p) => sum + p.score / p.total, 0) / plays.length) * 100)
}

function ratio(play: FinishedPlay): number {
  return play.score / play.total
}

function isNewer(a: FinishedPlay, b: FinishedPlay): boolean {
  return new Date(a.completed_at).getTime() > new Date(b.completed_at).getTime()
}

/** How a game decides which of a student's plays is their best: by percent, or by points. */
export type RankBy = 'percent' | 'points'

/**
 * Points for speed-bonus and Reef Runner games, percent otherwise: the same rule
 * class_leaderboard() uses on the server.
 */
export function rankByFor(game: Pick<GameInstance, 'speed_bonus' | 'template'>): RankBy {
  return game.speed_bonus || game.template === 'reef-runner' ? 'points' : 'percent'
}

const rankValue = (play: FinishedPlay, rankBy: RankBy): number =>
  rankBy === 'points' ? (play.points ?? 0) : ratio(play)

/**
 * Each student's best play (highest percent or points, most recent on ties) and most
 * recent play of one game. Class accuracy uses best plays; the grid uses most recent.
 * Use the same `rankBy` the leaderboard uses: points when the game has a speed bonus.
 */
export function pickPlays(plays: readonly FinishedPlay[], rankBy: RankBy = 'percent') {
  const best = new Map<string, FinishedPlay>()
  const latest = new Map<string, FinishedPlay>()
  for (const play of plays) {
    const currentBest = best.get(play.student_id)
    if (
      !currentBest ||
      rankValue(play, rankBy) > rankValue(currentBest, rankBy) ||
      (rankValue(play, rankBy) === rankValue(currentBest, rankBy) && isNewer(play, currentBest))
    ) {
      best.set(play.student_id, play)
    }
    const currentLatest = latest.get(play.student_id)
    if (!currentLatest || isNewer(play, currentLatest)) latest.set(play.student_id, play)
  }
  return { best, latest }
}

export type QuestionAccuracy = {
  question: MultipleChoiceQuestion
  /** Zero-based position in the question set (shown as Q1, Q2, …). */
  index: number
  correct: number
  /** Students whose best play answered this exact question. */
  answered: number
  /** Null when nobody has answered it yet. */
  percent: number | null
}

/**
 * Percent correct per question across students' best plays, most-missed first.
 * Only answers to the current version of a question count: an edited question has
 * a new id, so older answers to it are left out.
 */
export function questionAccuracy(
  questionSet: QuestionSet,
  bestPlays: Iterable<FinishedPlay>,
  answers: readonly PlayAnswer[],
): QuestionAccuracy[] {
  const sessionIds = new Set([...bestPlays].map((p) => p.id))
  const rows = questionSet.questions.map((question, index) => {
    const graded = answers.filter(
      (a) => sessionIds.has(a.session_id) && a.question_id === question.id,
    )
    const correct = graded.filter((a) => a.is_correct).length
    return {
      question,
      index,
      correct,
      answered: graded.length,
      percent: graded.length ? Math.round((correct / graded.length) * 100) : null,
    }
  })
  return rows.sort((a, b) => {
    if (a.percent === b.percent) return a.index - b.index
    if (a.percent === null) return 1
    if (b.percent === null) return -1
    return a.percent - b.percent
  })
}

/** question id → right/wrong for one play. Questions it didn't answer are missing. */
export function answersByQuestion(
  play: FinishedPlay | undefined,
  answers: readonly PlayAnswer[],
): Map<string, boolean> {
  const map = new Map<string, boolean>()
  if (!play) return map
  for (const a of answers) if (a.session_id === play.id) map.set(a.question_id, a.is_correct)
  return map
}
