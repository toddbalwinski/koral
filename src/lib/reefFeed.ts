import { reefCatalogItem } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

/**
 * What classmates added or upgraded since the student last looked, newest first. Nothing on a
 * first visit (seenAt null), so a new student isn't shown the whole reef as "new".
 */
export function newSince(items: readonly ReefPlacement[], seenAt: Date | null): ReefPlacement[] {
  if (!seenAt) return []
  return items
    .filter((p) => !p.mine && new Date(p.changedAt) > seenAt)
    .sort((a, b) => b.changedAt.localeCompare(a.changedAt))
}

/** "Maya added a yoga studio" / "The yoga studio grew to level 2". First names only. */
export function feedLine(p: ReefPlacement): string {
  const name = (reefCatalogItem(p.itemId)?.name ?? 'something').toLowerCase()
  if (p.level > 1) return `The ${name} grew to level ${p.level}`
  // The server already shortens classmates' names ("First L.").
  const who = p.addedBy ?? 'A classmate'
  return `${who} added ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`
}
