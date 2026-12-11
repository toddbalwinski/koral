// Streaks and badges (context/archive/upgrade-plan.md, chunk 3), worked out from the student's own plays.
// Nothing is stored: a badge is earned when the plays say so.

/** A day as YYYY-MM-DD in the student's own time zone. */
function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/**
 * Days in a row with at least one finished play (practice and reviews count). `current` stays
 * alive through today if they played yesterday, so a streak isn't lost before the day is over.
 */
export function streak(
  finishedAt: readonly string[],
  now = new Date(),
): { current: number; best: number } {
  const days = new Set(finishedAt.map((iso) => dayKey(new Date(iso))))
  if (days.size === 0) return { current: 0, best: 0 }
  // Longest run: walk the sorted days, counting consecutive ones.
  const sorted = [...days].sort()
  let best = 1
  let run = 1
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00`)
    run = dayKey(addDays(prev, 1)) === sorted[i] ? run + 1 : 1
    best = Math.max(best, run)
  }
  let start = days.has(dayKey(now)) ? now : addDays(now, -1)
  let current = 0
  while (days.has(dayKey(start))) {
    current++
    start = addDays(start, -1)
  }
  return { current, best }
}

export type Badge = { id: string; name: string; description: string; earned: boolean }

type Play = {
  game_instance_id: string
  completed_at: string
  score: number
  total: number
  stars: number | null
}

/** The badges, earned or not, in the order they're shown. */
export function badges(
  scored: readonly Play[],
  practiceRounds: number,
  bestStreak: number,
): Badge[] {
  const threeStarGames = new Set(scored.filter((p) => p.stars === 3).map((p) => p.game_instance_id))
  // A comeback: a later play of a game beat an earlier one by 30 points or more.
  const byGame = new Map<string, Play[]>()
  for (const p of scored)
    byGame.set(p.game_instance_id, [...(byGame.get(p.game_instance_id) ?? []), p])
  const comeback = [...byGame.values()].some((plays) => {
    const ordered = [...plays].sort((a, b) => a.completed_at.localeCompare(b.completed_at))
    let lowest = Infinity
    return ordered.some((p) => {
      const percent = (p.score / p.total) * 100
      const jumped = percent - lowest >= 30
      lowest = Math.min(lowest, percent)
      return jumped
    })
  })
  return [
    {
      id: 'first-play',
      name: 'First dive',
      description: 'Finish your first game',
      earned: scored.length > 0,
    },
    {
      id: 'ten-plays',
      name: 'Regular',
      description: 'Finish 10 games',
      earned: scored.length >= 10,
    },
    {
      id: 'three-stars',
      name: 'Star catcher',
      description: 'Get 3 stars in a game',
      earned: threeStarGames.size > 0,
    },
    {
      id: 'five-perfect',
      name: 'Superstar',
      description: 'Get 3 stars in 5 different games',
      earned: threeStarGames.size >= 5,
    },
    {
      id: 'comeback',
      name: 'Comeback',
      description: 'Beat your score in a game by 30 points',
      earned: comeback,
    },
    {
      id: 'reviewer',
      name: 'Reviewer',
      description: 'Finish 5 practice or review rounds',
      earned: practiceRounds >= 5,
    },
    {
      id: 'streak-3',
      name: 'On a roll',
      description: 'Play 3 days in a row',
      earned: bestStreak >= 3,
    },
    {
      id: 'streak-7',
      name: 'Week strong',
      description: 'Play 7 days in a row',
      earned: bestStreak >= 7,
    },
  ]
}
