import { describe, expect, it } from 'vitest'
import { shuffleRound } from '@/lib/shuffle'
import type { AnswerSubmission, PlayableQuestionSet } from '@/lib/types'

// With "fewer choices" the server sends 3 of 4 choices plus their original indexes.
const set: PlayableQuestionSet = {
  version: 1,
  title: 't',
  gradeLevel: 3,
  questions: [{ id: 'q', prompt: 'p', choices: ['a', 'c', 'd'], choiceIds: [0, 2, 3] }],
}

describe('shuffleRound with choices taken away', () => {
  it('grades the shown choice by its original index, and maps the result back', async () => {
    const { wrapGrade } = shuffleRound(set, { questions: false, choices: false })
    let sent: AnswerSubmission | null = null
    const grade = wrapGrade(async (a) => {
      sent = a
      return { questionId: 'q', isCorrect: true, chosenIndex: 2, correctIndex: 2, points: 1000 }
    })
    const result = await grade({ questionId: 'q', choiceIndex: 1 })
    expect(sent!.choiceIndex).toBe(2) // "c" is original choice 2
    expect(result.correctIndex).toBe(1) // shown second
    expect(result.chosenIndex).toBe(1)
  })

  it('keeps the mapping when choices are shuffled too', async () => {
    const order = [0.9, 0.1] // deterministic shuffle
    let i = 0
    const { questionSet, wrapGrade } = shuffleRound(
      set,
      { questions: false, choices: true },
      () => order[i++ % 2],
    )
    const shown = questionSet.questions[0].choices
    const at = shown.indexOf('d')
    let sent: AnswerSubmission | null = null
    await wrapGrade(async (a) => {
      sent = a
      return { questionId: 'q', isCorrect: false, chosenIndex: 3, correctIndex: 0, points: 0 }
    })({ questionId: 'q', choiceIndex: at })
    expect(sent!.choiceIndex).toBe(3)
  })
})
