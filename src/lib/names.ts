// What classmates see of a student's name: "First L.", or "A classmate" when the teacher flagged it.
// Mirrors public.classmate_name() (migration student_privacy); the e2e mock uses this one.

export function classmateName(fullName: string | null | undefined, flagged = false): string {
  const words = (fullName ?? '').trim().split(/\s+/).filter(Boolean)
  if (flagged || words.length === 0) return 'A classmate'
  return words.length > 1 ? `${words[0]} ${words[1][0]}.` : words[0]
}

/** A name as the database stores it after a change: spaces tidied, 1-40 letters, or null if not allowed. */
export function cleanName(name: string): string | null {
  const tidy = name.trim().replace(/\s+/g, ' ')
  return tidy.length >= 1 && tidy.length <= 40 ? tidy : null
}
