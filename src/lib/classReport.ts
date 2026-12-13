// How a student is doing in each of their classes, for My progress and the class cards. Pure
// functions over the plays already loaded (students only ever load their own).
import { averagePercent } from '@/lib/results'
import type { FinishedPlay } from '@/lib/games'

type Class = { id: string; name: string }
type Game = {
  id: string
  class_id: string
  due_at: string | null
  archived_at?: string | null
}

/** Averages this far apart (percentage points) are worth calling better or worse. */
const CLEAR_GAP = 5

export type ClassReport = {
  classId: string
  name: string
  /** Right answers over questions in every scored play, as a whole percent; null before any play. */
  average: number | null
  /** Games set in the class (an archived game counts only if they played it). */
  games: number
  played: number
  /** Their best stars in each game, added up. */
  stars: number
  /** Of the games whose due date has passed: first played in time, late, or not at all. */
  onTime: number
  late: number
  missing: number
  /** Recent plays against earlier ones, in points; null under four plays. */
  change: number | null
}

export function classReport(
  klass: Class,
  allGames: readonly Game[],
  allPlays: readonly FinishedPlay[],
  now = new Date(),
): ClassReport {
  const inClass = allGames.filter((g) => g.class_id === klass.id)
  const ids = new Set(inClass.map((g) => g.id))
  const plays = allPlays
    .filter((p) => ids.has(p.game_instance_id))
    .sort((a, b) => new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime())
  const report: ClassReport = {
    classId: klass.id,
    name: klass.name,
    average: averagePercent(plays),
    games: 0,
    played: 0,
    stars: 0,
    onTime: 0,
    late: 0,
    missing: 0,
    change: null,
  }
  for (const game of inClass) {
    const own = plays.filter((p) => p.game_instance_id === game.id)
    if (own.length === 0 && game.archived_at) continue
    report.games++
    if (own.length > 0) report.played++
    report.stars += Math.max(0, ...own.map((p) => p.stars ?? 0))
    if (!game.due_at) continue
    const due = new Date(game.due_at)
    if (own.length > 0) {
      if (new Date(own[0].completed_at) <= due) report.onTime++
      else report.late++
    } else if (due < now) report.missing++
  }
  if (plays.length >= 4) {
    const half = Math.floor(plays.length / 2)
    report.change =
      averagePercent(plays.slice(plays.length - half))! - averagePercent(plays.slice(0, half))!
  }
  return report
}

/** The one sentence worth saying about several classes, in plain words; null with fewer than two played. */
export function compareClasses(reports: readonly ClassReport[]): string | null {
  const scored = reports
    .filter((r) => r.average !== null)
    .sort((a, b) => b.average! - a.average! || a.name.localeCompare(b.name))
  if (scored.length < 2) return null
  const best = scored[0]
  const lowest = scored.at(-1)!
  if (best.average! - lowest.average! < CLEAR_GAP)
    return `You're doing about the same in all your classes, around ${best.average}%.`
  return `You're doing best in ${best.name} (${best.average}%). ${lowest.name} needs the most practice (${lowest.average}%).`
}

/** "Up 12 points lately", "Down 8 points lately", or "Steady"; null under four plays. */
export function changeText(change: number | null): string | null {
  if (change === null) return null
  if (Math.abs(change) < CLEAR_GAP) return 'Steady'
  return `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change)} points lately`
}
