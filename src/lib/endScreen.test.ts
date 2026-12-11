import { describe, expect, it } from 'vitest'
import { endScreenModel, missedExplanations, missedPrompts } from '@/lib/endScreen'
import type { EndScreenResult } from '@/lib/endScreen'

// context/game-design.md §7.
const result = (patch: Partial<EndScreenResult> = {}): EndScreenResult => ({
  score: 8,
  total: 10,
  questions: 10,
  endless: false,
  practice: false,
  saved: true,
  stars: 2,
  missedPrompts: ['3 x 4 = ?', '6 x 7 = ?'],
  ...patch,
})
const prompts = (n: number) => Array.from({ length: n }, (_, i) => `Question ${i + 1}`)

describe('endScreenModel', () => {
  it('leads with what the student got right, then stars and coins with the reason', () => {
    // First play of the game: 8 new right answers and 2 star levels = 90 coins.
    const m = endScreenModel(result(), null, 90)
    expect(m.headline).toBe('You got 8 of 10 right')
    expect(m.stars).toBe(2)
    expect(m.coins).toEqual({ amount: 90, reason: 'for 8 new right answers and 2 new stars' })
    expect(m.newBest).toBe(false) // nothing to beat yet
  })

  it('makes practising the missed questions the main button when anything was missed', () => {
    const m = endScreenModel(result(), null, 0)
    expect(m.practice).toEqual({ prompts: ['3 x 4 = ?', '6 x 7 = ?'], more: 0 })
    expect(m.primary).toBe('practice')
  })

  it('lists at most 5 missed questions and counts the rest', () => {
    const m = endScreenModel(result({ score: 2, missedPrompts: prompts(8), stars: 0 }), null, 20)
    expect(m.practice).toEqual({ prompts: prompts(5), more: 3 })
  })

  it('perfect: 3 stars, nothing to practice, Done is the main button', () => {
    const m = endScreenModel(
      result({ score: 10, stars: 3, missedPrompts: [] }),
      { stars: 2, score: 9 },
      15,
    )
    expect(m.headline).toBe('You got 10 of 10 right')
    expect(m.stars).toBe(3)
    expect(m.practice).toBeNull()
    expect(m.primary).toBe('done')
    expect(m.newBest).toBe(true)
    expect(m.coins).toEqual({ amount: 15, reason: 'for 1 new right answer and a new star' })
  })

  it('zero right: still informational, with practice first and no coins line', () => {
    const m = endScreenModel(result({ score: 0, stars: 0, missedPrompts: prompts(10) }), null, 0)
    expect(m.headline).toBe('You got 0 of 10 right')
    expect(m.stars).toBe(0)
    expect(m.coins).toBeNull()
    expect(m.primary).toBe('practice')
  })

  it('says New best when the stars or the right answers beat the previous best play', () => {
    expect(endScreenModel(result({ score: 9 }), { stars: 2, score: 8 }, 10).newBest).toBe(true)
    expect(endScreenModel(result({ stars: 2 }), { stars: 1, score: 8 }, 5).newBest).toBe(true)
    expect(endScreenModel(result(), { stars: 2, score: 8 }, 0).newBest).toBe(false)
    expect(endScreenModel(result({ score: 6, stars: 1 }), { stars: 2, score: 8 }, 0).newBest).toBe(
      false,
    )
  })

  it('endless: counts right answers, not "of N"', () => {
    const m = endScreenModel(
      result({ endless: true, score: 14, total: 17, stars: 2, missedPrompts: prompts(2) }),
      { stars: 1, score: 9 },
      5,
    )
    expect(m.headline).toBe('You got 14 right before your lives ran out')
    expect(m.newBest).toBe(true)
    expect(m.coins).toEqual({ amount: 5, reason: 'for a new star' })
  })

  it('practice plays show no stars, coins, or new best', () => {
    const m = endScreenModel(
      result({ practice: true, score: 2, total: 2, stars: null, missedPrompts: [] }),
      { stars: 1, score: 5 },
      0,
    )
    expect(m.headline).toBe('Practice done! You got 2 of 2 right')
    expect([m.stars, m.coins, m.newBest, m.practice]).toEqual([null, null, false, null])
    expect(m.primary).toBe('done')
  })

  it('previews show local stars and no coins', () => {
    const m = endScreenModel(result({ saved: false }), null, null)
    expect(m.stars).toBe(2)
    expect(m.coins).toBeNull()
    expect(m.note).toBe('Preview: nothing is saved.')
  })

  it('falls back to a plain reason when the coins do not split cleanly', () => {
    expect(endScreenModel(result(), { stars: 2, score: 8 }, 7).coins).toEqual({
      amount: 7,
      reason: 'for this play',
    })
  })
})

describe('endScreenModel with points (speed bonus, Reef Runner)', () => {
  it('shows the points and counts a points record as a new best', () => {
    const m = endScreenModel(result({ points: 9200 }), { stars: 2, score: 8, points: 8800 }, 0)
    expect(m.points).toBe(9200)
    expect(m.newBest).toBe(true)
  })
  it('hides points for games scored by right answers', () => {
    expect(endScreenModel(result(), null, 0).points).toBeNull()
  })

  it('a review shows its coins, but a plain practice round never does', () => {
    const review = endScreenModel(result({ practice: true, review: true, stars: null }), null, 10)
    expect(review.headline).toBe('Review done! You got 8 of 10 right')
    expect(review.coins).toEqual({ amount: 10, reason: 'for reviewing' })
    expect(review.stars).toBeNull()
    const practice = endScreenModel(result({ practice: true, stars: null }), null, 10)
    expect(practice.coins).toBeNull()
  })
})

describe('missed questions on the end screen', () => {
  const questions = [
    { id: 'a', prompt: 'A?' },
    { id: 'b', prompt: 'B?' },
  ]
  it('lists missed prompts in order, and the reasons only for misses that have one', () => {
    expect(missedPrompts(questions, ['b', 'a', 'gone'])).toEqual(['B?', 'A?', ''])
    expect(missedExplanations(questions, ['a', 'b'], { b: 'Because.', c: 'Unused.' })).toEqual({
      'B?': 'Because.',
    })
  })
})
