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
