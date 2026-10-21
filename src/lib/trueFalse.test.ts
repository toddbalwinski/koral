import { describe, expect, it } from 'vitest'
import { isTrueFalse, questionSetIssues } from '@/lib/questionSet'
import {
  draftToCandidate,
  emptyDraft,
  emptyTrueFalseQuestion,
  toTrueFalse,
} from '@/lib/questionSetDraft'
import { shuffleRound } from '@/lib/shuffle'

describe('true/false', () => {
  it('detects only the exact True/False pair', () => {
    expect(isTrueFalse(['True', 'False'])).toBe(true)
    expect(isTrueFalse(['False', 'True'])).toBe(false)
    expect(isTrueFalse(['True', 'False', 'Maybe'])).toBe(false)
  })

  it('toTrueFalse keeps a valid answer and drops an out-of-range one', () => {
    const q = { ...emptyTrueFalseQuestion(), choices: ['a', 'b', 'c'] }
    expect(toTrueFalse({ ...q, answerIndex: 1 })).toMatchObject({
      choices: ['True', 'False'],
      answerIndex: 1,
    })
    expect(toTrueFalse({ ...q, answerIndex: 2 }).answerIndex).toBeNull()
  })

  it('a true/false question passes validation once an answer is picked', () => {
    const draft = emptyDraft(3)
    draft.title = 'T/F'
    draft.questions = [{ ...emptyTrueFalseQuestion(), prompt: 'The sky is blue.', answerIndex: 0 }]
    expect(questionSetIssues(draftToCandidate(draft))).toEqual([])
  })

  it('shuffling choices never reorders True/False', () => {
    const { questionSet } = shuffleRound(
      {
        version: 1,
        title: 't',
        gradeLevel: 3,
        questions: [{ id: 'a', prompt: 'p', choices: ['True', 'False'] }],
      },
      { questions: false, choices: true },
      () => 0,
    )
    expect(questionSet.questions[0].choices).toEqual(['True', 'False'])
  })
})
