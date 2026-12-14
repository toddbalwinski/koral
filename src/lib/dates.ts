// Due dates are picked as a calendar day and stored as the end of that day in the
// teacher's time zone, so "Due Oct 30" means students have all of Oct 30.

const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })

/** "2026-10-30" from <input type="date"> → ISO timestamp for 23:59:59 local, or null if empty. */
export function dueAtFromDateInput(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, year, month, day] = match.map(Number)
  return new Date(year, month - 1, day, 23, 59, 59).toISOString()
}

/** The local calendar day of a due date, in <input type="date"> format. */
export function dateInputFromDueAt(dueAt: string | null): string {
  if (!dueAt) return ''
  const date = new Date(dueAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** Today's local calendar day, in <input type="date"> format. */
export function todayInput(now = new Date()): string {
  return dateInputFromDueAt(now.toISOString())
}

/**
 * Why a picked day (`value`, "2026-10-30") can't be used: it has already passed. `what` names it
 * ("due date"). The day a game already has (`saved`) is kept, so editing other settings of an
 * old game still works.
 */
export function pastDayProblem(
  value: string,
  what: string,
  saved = '',
  now = new Date(),
): string | null {
  if (!value || value === saved || value >= todayInput(now)) return null
  return `That ${what} has already passed. Pick today or a later day.`
}

/** The earliest day a date picker offers: today, or an earlier day the game already has. */
export function earliestDay(saved = '', now = new Date()): string {
  const today = todayInput(now)
  return saved && saved < today ? saved : today
}

/** "Oct 30" */
export function formatShortDate(iso: string): string {
  return shortDate.format(new Date(iso))
}

export function isPast(iso: string, now = new Date()): boolean {
  return new Date(iso).getTime() < now.getTime()
}

/** Sorts by due date, soonest first; games without one go last. Stable for ties. */
export function byDueDate<T extends { due_at: string | null }>(a: T, b: T): number {
  if (a.due_at === b.due_at) return 0
  if (!a.due_at) return 1
  if (!b.due_at) return -1
  return new Date(a.due_at).getTime() - new Date(b.due_at).getTime()
}
