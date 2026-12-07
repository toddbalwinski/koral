// Subject and tags: teacher-only labels on question sets and saved questions (never sent to
// students). The database checks the same limits (valid_tags() in the teacher_bank migration).

export type Subject = 'math' | 'reading' | 'science' | 'social-studies'

export const SUBJECTS: { id: Subject; label: string }[] = [
  { id: 'math', label: 'Math' },
  { id: 'reading', label: 'Reading and language arts' },
  { id: 'science', label: 'Science' },
  { id: 'social-studies', label: 'Social studies' },
]

export const TAG_LIMITS = { count: 5, length: 24 } as const

export type Labels = { subject: Subject | null; tags: string[] }

export const NO_LABELS: Labels = { subject: null, tags: [] }

export function subjectLabel(subject: Subject | null): string {
  return SUBJECTS.find((s) => s.id === subject)?.label ?? 'No subject'
}

export function asSubject(value: unknown): Subject | null {
  return SUBJECTS.some((s) => s.id === value) ? (value as Subject) : null
}

/**
 * Tags from what the teacher typed ("Fractions, unit 3"): split on commas, trimmed, cut to 24
 * characters, without repeats (ignoring case), at most five.
 */
export function parseTags(text: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const part of text.split(',')) {
    const tag = part.trim().slice(0, TAG_LIMITS.length).trim()
    const key = tag.toLowerCase()
    if (!tag || seen.has(key)) continue
    seen.add(key)
    out.push(tag)
    if (out.length === TAG_LIMITS.count) break
  }
  return out
}

/** True when labels match a filter: a subject (or any), and a tag (or any), ignoring case. */
export function matchesLabels(
  labels: Labels,
  subject: Subject | null,
  tag: string | null,
): boolean {
  return (
    (subject === null || labels.subject === subject) &&
    (tag === null || labels.tags.some((t) => t.toLowerCase() === tag.toLowerCase()))
  )
}

/** Every tag used, once each (first spelling wins), sorted. */
export function allTags(items: readonly Labels[]): string[] {
  const byKey = new Map<string, string>()
  for (const item of items)
    for (const t of item.tags) if (!byKey.has(t.toLowerCase())) byKey.set(t.toLowerCase(), t)
  return [...byKey.values()].sort((a, b) => a.localeCompare(b))
}
