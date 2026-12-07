import { describe, expect, it } from 'vitest'
import {
  allPages,
  byId,
  idBatches,
  IN_BATCH,
  newestFirst,
  PAGE_SIZE,
  readInBatches,
} from '@/lib/paging'

describe('allPages', () => {
  it('keeps reading until a page comes back short', async () => {
    const total = PAGE_SIZE * 2 + 5
    const asked: [number, number][] = []
    const rows = await allPages(async (from, to) => {
      asked.push([from, to])
      const data = Array.from(
        { length: Math.max(0, Math.min(to, total - 1) - from + 1) },
        (_, i) => from + i,
      )
      return { data, error: null }
    })
    expect(rows).toHaveLength(total)
    expect(rows.at(-1)).toBe(total - 1)
    expect(asked).toEqual([
      [0, PAGE_SIZE - 1],
      [PAGE_SIZE, PAGE_SIZE * 2 - 1],
      [PAGE_SIZE * 2, PAGE_SIZE * 3 - 1],
    ])
  })

  it('reads one more (empty) page when the total is an exact multiple', async () => {
    let calls = 0
    const rows = await allPages(async (from) => {
      calls++
      return { data: from < PAGE_SIZE ? Array(PAGE_SIZE).fill(0) : [], error: null }
    })
    expect(rows).toHaveLength(PAGE_SIZE)
    expect(calls).toBe(2)
  })

  it('throws the first error', async () => {
    await expect(allPages(async () => ({ data: null, error: new Error('nope') }))).rejects.toThrow(
      'nope',
    )
  })
})

describe('idBatches', () => {
  it('splits ids into sorted, unique batches of at most IN_BATCH', () => {
    const ids = Array.from(
      { length: IN_BATCH * 2 + 3 },
      (_, i) => `id-${String(i).padStart(4, '0')}`,
    )
    const batches = idBatches([...ids].reverse().concat(ids[0]))
    expect(batches.map((b) => b.length)).toEqual([IN_BATCH, IN_BATCH, 3])
    expect(batches.flat()).toEqual(ids)
  })

  it('gives no batches for no ids', () => {
    expect(idBatches([])).toEqual([])
  })
})

describe('readInBatches', () => {
  type Row = { id: string; parent: string; at: string }
  const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`
  // 250 parents, two rows each, some at the same moment (ties go by id).
  const rows: Row[] = Array.from({ length: 500 }, (_, i) => ({
    id: id(1000 - i),
    parent: id(i % 250),
    at: new Date(Date.UTC(2026, 11, 1, 0, 0, Math.floor(i / 3))).toISOString(),
  }))
  const order = newestFirst<Row>(
    (r) => r.at,
    (a, b) => byId(a.id, b.id),
  )

  it("reads long id lists in URL-sized batches and returns one query's order", async () => {
    const asked: string[][] = []
    const parents = [...new Set(rows.map((r) => r.parent))]
    const result = await readInBatches(
      parents,
      async (batch) => {
        asked.push(batch)
        return rows.filter((r) => batch.includes(r.parent))
      },
      order,
    )
    expect(asked.map((b) => b.length)).toEqual([IN_BATCH, IN_BATCH, 50])
    expect(result).toEqual([...rows].sort(order))
    expect(result).toHaveLength(500)
    // Newest first, and equal times by id like Postgres.
    expect(result[0].at >= result[1].at).toBe(true)
    const tied = result.filter((r) => r.at === result[0].at)
    expect(tied.map((r) => r.id)).toEqual(tied.map((r) => r.id).sort())
  })

  it('reads nothing for no ids, and passes errors on', async () => {
    let calls = 0
    expect(await readInBatches([], async () => (calls++, []), order)).toEqual([])
    expect(calls).toBe(0)
    await expect(
      readInBatches([id(1)], () => Promise.reject(new Error('boom')), order),
    ).rejects.toThrow('boom')
  })

  it('orders times with different fractions of a second correctly', () => {
    const at = (t: string) => ({ id: id(1), parent: id(1), at: t })
    const sorted = [
      at('2026-12-01T10:00:00+00:00'),
      at('2026-12-01T10:00:00.5+00:00'),
      at('2026-12-01T10:00:00.123456+00:00'),
    ].sort(order)
    expect(sorted.map((r) => r.at)).toEqual([
      '2026-12-01T10:00:00.5+00:00',
      '2026-12-01T10:00:00.123456+00:00',
      '2026-12-01T10:00:00+00:00',
    ])
  })
})
