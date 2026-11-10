import { describe, expect, it } from 'vitest'
import { allPages, PAGE_SIZE } from '@/lib/paging'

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
