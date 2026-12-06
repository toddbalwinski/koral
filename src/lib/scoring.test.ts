import { describe, expect, it } from 'vitest'
import { answerPoints, isBigQuestion } from '@/lib/scoring'

const base = { correct: true, speedBonus: true, timeLimitSeconds: 10 }

describe('answerPoints', () => {
  it('doubles a big question before the streak bonus', () => {
    expect(answerPoints({ ...base, elapsedMs: 5000, big: true })).toBe(1500)
    expect(answerPoints({ ...base, speedBonus: false, big: true, streak: 4 })).toBe(4000)
    expect(answerPoints({ ...base, correct: false, big: true })).toBe(0)
  })

  it('makes every fifth answer big', () => {
    expect([1, 4, 5, 9, 10].map(isBigQuestion)).toEqual([false, false, true, false, true])
  })

  it('gives nothing for a wrong answer', () => {
    expect(answerPoints({ ...base, correct: false, elapsedMs: 0 })).toBe(0)
  })
  it('is flat 1000 without a speed bonus', () => {
    expect(answerPoints({ ...base, speedBonus: false, elapsedMs: 9000 })).toBe(1000)
  })
  it('scales from 1000 down to 500 across the window', () => {
    expect(answerPoints({ ...base, elapsedMs: 0 })).toBe(1000)
    expect(answerPoints({ ...base, elapsedMs: 5000 })).toBe(750)
    expect(answerPoints({ ...base, elapsedMs: 10000 })).toBe(500)
  })
  it('rounds exact halves up, like the database', () => {
    // 999.5, 998.5, and 997.5 round to 1000, 999, and 998 (checked against Postgres round()).
    expect(answerPoints({ ...base, elapsedMs: 10 })).toBe(1000)
    expect(answerPoints({ ...base, elapsedMs: 30 })).toBe(999)
    expect(answerPoints({ ...base, elapsedMs: 50 })).toBe(998)
  })
  it('clamps slow or missing times to the minimum', () => {
    expect(answerPoints({ ...base, elapsedMs: 99999 })).toBe(500)
    expect(answerPoints({ ...base })).toBe(500)
  })
  it('uses a 20 second window when there is no timer', () => {
    expect(answerPoints({ ...base, timeLimitSeconds: null, elapsedMs: 10000 })).toBe(750)
  })
  it('adds the streak bonus on top: +500 per answer already in the streak, up to +2000', () => {
    const flat = { ...base, speedBonus: false }
    expect([0, 1, 2, 3, 4, 7].map((streak) => answerPoints({ ...flat, streak }))).toEqual([
      1000, 1500, 2000, 2500, 3000, 3000,
    ])
    expect(answerPoints({ ...base, elapsedMs: 5000, streak: 1 })).toBe(1250)
  })
  it('gives no streak bonus for a wrong answer', () => {
    expect(answerPoints({ ...base, correct: false, streak: 4 })).toBe(0)
  })
})
