import { describe, expect, it } from 'vitest'
import { duckAt, duckLine, duckSpeed, duckValue } from '@/games/target-shoot/gallery'

describe('Target Shoot gallery', () => {
  it('sends a bullseye duck every fifth, worth two', () => {
    expect([0, 1, 2, 3, 4].map(duckAt)).toEqual(['yellow', 'brown', 'white', 'yellow', 'target'])
    expect(duckValue('target')).toBe(2)
    expect(duckValue('brown')).toBe(1)
  })

  it('speeds the ducks up each stage and counts them', () => {
    expect(duckSpeed(2)).toBeGreaterThan(duckSpeed(0))
    expect(duckLine(1)).toBe('1 duck')
    expect(duckLine(7)).toBe('7 ducks')
  })
})
