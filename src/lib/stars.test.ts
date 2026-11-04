import { describe, expect, it } from 'vitest'
import { DEFAULT_ENDLESS_STAR_ROUNDS, endlessStarsFor, playStars, starsFor } from '@/lib/stars'

// context/game-design.md §5.
describe('starsFor (normal games, §5.1)', () => {
  it('gives 1 star from 50%, 2 from 80%, 3 only at 100%', () => {
    expect([0, 4, 5, 7, 8, 9, 10].map((correct) => starsFor(correct, 10))).toEqual([
      0, 0, 1, 1, 2, 2, 3,
    ])
  })
  it('counts exactly at a threshold, with no rounding', () => {
    // 1 of 2 is exactly 50%; 4 of 5 is exactly 80%; 79.99% stays below.
    expect(starsFor(1, 2)).toBe(1)
    expect(starsFor(4, 5)).toBe(2)
    expect(starsFor(7999, 10000)).toBe(1)
    expect(starsFor(8000, 10000)).toBe(2)
  })
  it('handles odd question counts without float error', () => {
    expect(starsFor(2, 3)).toBe(1) // 66.7%
    expect(starsFor(3, 3)).toBe(3)
    expect(starsFor(1, 3)).toBe(0) // 33.3%
  })
  it('gives 0 stars for zero questions', () => {
    expect(starsFor(0, 0)).toBe(0)
  })
})

describe('endlessStarsFor (endless games, §5.2)', () => {
  it('uses rounds x questions right answers for 3 stars, half for 2, a quarter for 1', () => {
    // 10 questions, default 2 rounds: 5 / 10 / 20.
    expect([0, 4, 5, 9, 10, 19, 20, 35].map((c) => endlessStarsFor(c, 10, 2))).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3,
    ])
  })
  it('rounds the 1- and 2-star targets up', () => {
    // 3 questions, 1 round: target 3, so 1 star at ceil(0.75) = 1 and 2 stars at ceil(1.5) = 2.
    expect([0, 1, 2, 3].map((c) => endlessStarsFor(c, 3, 1))).toEqual([0, 1, 2, 3])
  })
  it('defaults to 2 rounds', () => {
    expect(DEFAULT_ENDLESS_STAR_ROUNDS).toBe(2)
  })
  it('gives 0 stars for zero questions', () => {
    expect(endlessStarsFor(5, 0, 2)).toBe(0)
  })
})

describe('playStars', () => {
  it('uses the percent rule unless the game is endless', () => {
    expect(playStars({ correct: 8, questions: 10, endless: false })).toBe(2)
    expect(playStars({ correct: 8, questions: 10, endless: true, endlessStarRounds: 2 })).toBe(1)
  })
  it('uses the default rounds when an endless game has none set', () => {
    expect(playStars({ correct: 20, questions: 10, endless: true })).toBe(3)
    expect(playStars({ correct: 20, questions: 10, endless: true, endlessStarRounds: null })).toBe(
      3,
    )
  })
})
