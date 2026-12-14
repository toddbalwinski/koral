import { describe, expect, it, vi } from 'vitest'
import { previewRound } from '@/lib/play'
import type { QuestionSet } from '@/lib/types'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const questionSet: QuestionSet = {
  version: 1,
  title: 't',
  gradeLevel: 4,
  questions: [
    { id: 'q1', prompt: 'p', choices: ['a', 'b'], answerIndex: 1 },
    { id: 'q2', prompt: 'p', choices: ['a', 'b'], answerIndex: 0 },
  ],
}

const reef = {
  template: 'reef-runner',
  reveal_answers: true,
  speed_bonus: false,
  time_limit_seconds: null,
  lives: 2,
  endless: true,
  endless_star_rounds: 2,
} as const

describe('previewRound', () => {
  it('adds the streak bonus across rounds in Reef Runner, like the server', async () => {
    const round = previewRound(questionSet, reef)
    const points = []
    for (const [questionId, choiceIndex, r] of [
      ['q1', 1, 0],
      ['q2', 0, 0],
      ['q1', 1, 1],
    ] as const) {
      points.push((await round.grade({ questionId, choiceIndex, round: r })).points)
    }
    expect(points).toEqual([1000, 1500, 2000])
    expect(await round.finish()).toMatchObject({ score: 3, total: 3, points: 4500 })
  })

  it('doubles every fifth answer and shields a wrong answer after five in a row, like the server', async () => {
    const round = previewRound(questionSet, reef)
    const results = []
    for (let r = 0; r < 3; r++) {
      results.push(await round.grade({ questionId: 'q1', choiceIndex: 1, round: r }))
      results.push(await round.grade({ questionId: 'q2', choiceIndex: 0, round: r }))
    }
    expect(results.map((x) => x.points)).toEqual([1000, 1500, 2000, 2500, 4000, 3000])
    expect(results[4]).toMatchObject({ big: true, shield: true })
    // Two wrong answers: the shield takes the first, the second uses a life; one life left.
    const first = await round.grade({ questionId: 'q1', choiceIndex: 0, round: 3 })
    expect(first).toMatchObject({ shielded: true, shield: false })
    const second = await round.grade({ questionId: 'q2', choiceIndex: 1, round: 3 })
    expect(second.shielded).toBe(false)
    await expect(round.grade({ questionId: 'q1', choiceIndex: 1, round: 4 })).resolves.toBeTruthy()
  })

  it('gives the next question more time after 3 right in a timed game, like the server', async () => {
    const four: QuestionSet = {
      ...questionSet,
      questions: [1, 2, 3, 4].map((n) => ({
        id: `q${n}`,
        prompt: 'p',
        choices: ['a', 'b'],
        answerIndex: 0,
      })),
    }
    const timed = {
      ...reef,
      template: 'fish-catch',
      endless: false,
      speed_bonus: true,
      time_limit_seconds: 10,
    } as const
    const round = previewRound(four, timed)
    const slow = []
    for (const id of ['q1', 'q2', 'q3']) {
      slow.push((await round.grade({ questionId: id, choiceIndex: 0, elapsedMs: 0 })).slowmo)
    }
    expect(slow).toEqual([false, false, true])
    // 10 s into a 15 s window instead of 10 s: 667 points, not 500.
    const fourth = await round.grade({ questionId: 'q4', choiceIndex: 0, elapsedMs: 10_000 })
    expect(fourth).toMatchObject({ points: 667, slowmo: false })
    // Reef Runner has no timer, so no slow-mo.
    const reefRound = previewRound(four, reef)
    for (const id of ['q1', 'q2']) await reefRound.grade({ questionId: id, choiceIndex: 0 })
    expect((await reefRound.grade({ questionId: 'q3', choiceIndex: 0 })).slowmo).toBe(false)
  })

  it('returns the original result for a retry in the same round', async () => {
    const round = previewRound(questionSet, reef)
    await round.grade({ questionId: 'q1', choiceIndex: 0 })
    const retry = await round.grade({ questionId: 'q1', choiceIndex: 1 })
    expect(retry).toMatchObject({ chosenIndex: 0, isCorrect: false, correctIndex: 1, points: 0 })
  })

  it('refuses new answers once the lives are used up', async () => {
    const round = previewRound(questionSet, reef)
    await round.grade({ questionId: 'q1', choiceIndex: 0 })
    await round.grade({ questionId: 'q2', choiceIndex: 1 })
    await expect(round.grade({ questionId: 'q1', choiceIndex: 1, round: 1 })).rejects.toThrow(
      'No lives left.',
    )
  })

  it('keeps other templates as before: no streak bonus, lives, or rounds', async () => {
    const round = previewRound(questionSet, { ...reef, template: 'target-shoot' })
    await round.grade({ questionId: 'q1', choiceIndex: 0 })
    await round.grade({ questionId: 'q2', choiceIndex: 1 })
    const third = await round.grade({ questionId: 'q1', choiceIndex: 1 })
    expect(third.chosenIndex).toBe(0)
    await expect(round.grade({ questionId: 'q1', choiceIndex: 1, round: 1 })).rejects.toThrow(
      'That round is not in this game.',
    )
    const fresh = previewRound(questionSet, { ...reef, template: 'target-shoot' })
    expect((await fresh.grade({ questionId: 'q1', choiceIndex: 1 })).points).toBe(1000)
    expect((await fresh.grade({ questionId: 'q2', choiceIndex: 0 })).points).toBe(1000)
  })

  it('finishes with local stars and no coins; practice previews get no stars', async () => {
    const timed = { ...reef, template: 'target-shoot', endless: false } as const
    const round = previewRound(questionSet, timed)
    await round.grade({ questionId: 'q1', choiceIndex: 1 })
    await round.grade({ questionId: 'q2', choiceIndex: 1 })
    expect(await round.finish()).toMatchObject({ score: 1, total: 2, stars: 1, coinsAwarded: null })
    // Endless Reef Runner: 3 right of a 2-round target (4) is 2 stars.
    const endless = previewRound(questionSet, reef)
    await endless.grade({ questionId: 'q1', choiceIndex: 1 })
    await endless.grade({ questionId: 'q2', choiceIndex: 0 })
    await endless.grade({ questionId: 'q1', choiceIndex: 1, round: 1 })
    expect((await endless.finish()).stars).toBe(2)
    const practice = previewRound(questionSet, timed, ['q2'])
    expect(practice.practice).toBe(true)
    await practice.grade({ questionId: 'q2', choiceIndex: 0 })
    expect(await practice.finish()).toMatchObject({ score: 1, total: 1, stars: null })
    await expect(practice.grade({ questionId: 'q1', choiceIndex: 1 })).rejects.toThrow()
  })
})
