import type { FinishedPlay } from '@/lib/games'
import type { PlayAnswer } from '@/lib/results'

// A student's own plays of one game, as the student home shows them. Plays are newest first.

/** One game's plays, newest first. */
export function playsOfGame(sessions: readonly FinishedPlay[], gameId: string): FinishedPlay[] {
  return sessions.filter((s) => s.game_instance_id === gameId)
}

/** The highest-scoring play (the earliest of equal scores, as the list is newest first), or null. */
export function bestPlay(plays: readonly FinishedPlay[]): FinishedPlay | null {
  if (plays.length === 0) return null
  return plays.reduce((best, s) => (s.score > best.score ? s : best))
}

/** Highest points so far; 0 before a first play (plays from before points count as 0). */
export function bestPointsOf(plays: readonly FinishedPlay[]): number {
  return Math.max(0, ...plays.map((s) => s.points ?? 0))
}

/** The questions answered wrong in one play. */
export function missedQuestionIds(
  play: FinishedPlay | undefined,
  answers: readonly PlayAnswer[],
): string[] {
  if (!play) return []
  return answers.filter((a) => a.session_id === play.id && !a.is_correct).map((a) => a.question_id)
}

/** The line under the greeting when there's no "Play next" card. */
export function homeLede(loading: boolean, classCount: number, gameCount: number): string {
  if (loading) return 'Loading your games…'
  if (classCount === 0) return 'Type the code your teacher gave you to join your class.'
  if (gameCount === 0) return 'No games yet. Your teacher will add some soon.'
  return 'You’ve played every game. Play one again to beat your best.'
}
