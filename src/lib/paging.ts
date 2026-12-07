// Supabase returns at most 1000 rows per request and says nothing when it stops there, so a
// list that can grow past that must be read page by page.

export const PAGE_SIZE = 1000

/**
 * Every row of a query, read PAGE_SIZE at a time. `page(from, to)` runs the query with
 * `.range(from, to)`; it must have a stable order (end with a unique column) or rows can be
 * skipped or repeated between pages.
 */
export async function allPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) return rows
  }
}

/**
 * Ids for `.in(...)`, in batches small enough for the request URL (a UUID is about 37
 * characters there, and the gateway refuses URLs much past 8 KB). Sorted, so batches read in
 * order of the id give the same order as one query would.
 */
export const IN_BATCH = 100

export function idBatches(ids: readonly string[]): string[][] {
  const sorted = [...new Set(ids)].sort()
  const batches: string[][] = []
  for (let i = 0; i < sorted.length; i += IN_BATCH) batches.push(sorted.slice(i, i + IN_BATCH))
  return batches
}

/**
 * Runs `read` for each batch of `ids` (see idBatches) and returns every row, sorted by
 * `order` so the result matches what one query with the same `.order()` would return.
 */
export async function readInBatches<T>(
  ids: readonly string[],
  read: (batch: string[]) => PromiseLike<T[]>,
  order: (a: T, b: T) => number,
): Promise<T[]> {
  const batches = await Promise.all(idBatches(ids).map(read))
  return batches.flat().sort(order)
}

/** Postgres's `order by id` for uuids (byte order, the same as their lowercase text). */
export function byId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Newest first by an ISO timestamp column; `tieBreak` orders equal times. */
export function newestFirst<T>(
  time: (row: T) => string,
  tieBreak: (a: T, b: T) => number = () => 0,
) {
  return (a: T, b: T) => Date.parse(time(b)) - Date.parse(time(a)) || tieBreak(a, b)
}
