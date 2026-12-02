import { describe, expect, it } from 'vitest'
import { catches, columnX, sinkMs, stepColumn } from '@/games/pearl-drop/pearls'

describe('Pearl Drop rules', () => {
  it('spaces the columns evenly', () => {
    expect([0, 1, 2, 3].map((i) => columnX(i, 4, 800))).toEqual([160, 320, 480, 640])
    expect(columnX(0, 2, 800)).toBeCloseTo(266.67, 1)
  })

  it('lands pearls one at a time, each column at a different moment', () => {
    const times = [0, 1, 2, 3].map((i) => sinkMs(i, 4))
    expect(new Set(times).size).toBe(4)
    expect(Math.min(...times)).toBe(6000)
    expect(Math.max(...times)).toBe(9000)
    expect(new Set([0, 1].map((i) => sinkMs(i, 2))).size).toBe(2)
  })

  it('keeps the clam on the board', () => {
    expect(stepColumn(0, -1, 4)).toBe(0)
    expect(stepColumn(3, 1, 4)).toBe(3)
    expect(stepColumn(1, 1, 4)).toBe(2)
  })

  it('catches only a pearl that lands on a resting clam', () => {
    expect(catches(2, false, 2)).toBe(true)
    expect(catches(2, true, 2)).toBe(false)
    expect(catches(1, false, 2)).toBe(false)
  })
})
