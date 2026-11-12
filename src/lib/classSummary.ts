import { isForStudent } from '@/lib/assignments'
import { byDueDate, formatShortDate, isPast } from '@/lib/dates'

type Game = { id: string; title: string; due_at: string | null; student_ids?: string[] | null }
type Play = { game_instance_id: string; student_id: string }

/**
 * The one line under a class's name on the teacher dashboard: the fact that most needs
 * attention, from the class's own data. Soonest-due game with students still to play wins.
 */
export function classFinding(
  joinCode: string,
  studentIds: readonly string[],
  games: readonly Game[],
  plays: readonly Play[],
  now = new Date(),
): string {
  if (studentIds.length === 0) return `No students yet. Share code ${joinCode} so they can join.`
  if (games.length === 0) return 'No games yet. A new game shows up on every student’s home.'

  // A game for a group only counts the students it's for.
  const waiting = [...games].sort(byDueDate).map((game) => {
    const forWhom = studentIds.filter((id) => isForStudent(game, id))
    return {
      game,
      of: forWhom.length,
      left: forWhom.filter(
        (id) => !plays.some((p) => p.game_instance_id === game.id && p.student_id === id),
      ).length,
    }
  })
  const next = waiting.find((w) => w.left > 0)
  if (!next) return 'Everyone has played every game.'

  const { game, left, of } = next
  const who = `${left} of ${of} ${of === 1 ? 'student' : 'students'}`
  const verb = left === 1 ? 'hasn’t' : 'haven’t'
  if (!game.due_at) return `${who} ${verb} played ${game.title} yet.`
  const due = formatShortDate(game.due_at)
  return isPast(game.due_at, now)
    ? `${who} ${verb} played ${game.title}, which was due ${due}.`
    : `${who} ${verb} played ${game.title} yet. It’s due ${due}.`
}
