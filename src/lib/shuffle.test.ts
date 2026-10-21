import { describe, expect, it } from 'vitest'
import { shuffleRound } from '@/lib/shuffle'
import type { PlayableQuestionSet } from '@/lib/types'

const set: PlayableQuestionSet = {
  version: 1,
  title: 't',
  gradeLevel: 3,
  questions: [
    { id: 'a', prompt: 'a', choices: ['w', 'x', 'y', 'z'] },
    { id: 'b', prompt: 'b', choices: ['p', 'q'] },
  ],
}

describe('shuffleRound', () => {
  it('leaves order alone when both options are off', () => {
    const { questionSet } = shuffleRound(set, { questions: false, choices: false })
    expect(questionSet).toEqual(set)
  })

  it('keeps the same questions and choices when shuffled', () => {
    const { questionSet } = shuffleRound(set, { questions: true, choices: true })
    expect(questionSet.questions.map((q) => q.id).sort()).toEqual(['a', 'b'])
    const a = questionSet.questions.find((q) => q.id === 'a')!
    expect([...a.choices].sort()).toEqual(['w', 'x', 'y', 'z'])
  })

  it('maps taps back to original indexes and results forward', async () => {
    // random() = 0 always picks index 0 for the swap, giving a deterministic permutation.
    const { questionSet, wrapGrade } = shuffleRound(
      set,
      { questions: false, choices: true },
      () => 0,
    )
    const shown = questionSet.questions[0].choices
    // The server's right answer is the original 'y' (index 2).
    const grade = wrapGrade(async ({ questionId, choiceIndex }) => ({
      questionId,
      chosenIndex: choiceIndex,
      isCorrect: choiceIndex === 2,
      correctIndex: 2,
      points: 0,
    }))
    const tapped = shown.indexOf('y')
    const result = await grade({ questionId: 'a', choiceIndex: tapped })
    expect(result.isCorrect).toBe(true)
    expect(shown[result.chosenIndex]).toBe('y')
    expect(shown[result.correctIndex!]).toBe('y')
  })
})
