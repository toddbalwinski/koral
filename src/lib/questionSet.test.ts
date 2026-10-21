import { describe, expect, it } from 'vitest'
import { parseQuestionSet, questionSetIssues, toPlayable } from '@/lib/questionSet'

const valid = {
  version: 1,
  title: 'Math',
  gradeLevel: 3,
  questions: [{ id: 'a', prompt: '1+1?', choices: ['1', '2'], answerIndex: 1 }],
}

describe('questionSet', () => {
  it('accepts a valid set', () => {
    expect(questionSetIssues(valid)).toEqual([])
    expect(parseQuestionSet(valid).questions[0].answerIndex).toBe(1)
  })

  it('rejects an answerIndex outside the choices', () => {
    const bad = { ...valid, questions: [{ ...valid.questions[0], answerIndex: 5 }] }
    expect(questionSetIssues(bad).length).toBeGreaterThan(0)
    expect(() => parseQuestionSet(bad)).toThrow(/Invalid question set/)
  })

  it('rejects an empty question list and a bad grade', () => {
    expect(questionSetIssues({ ...valid, questions: [] })).not.toEqual([])
    expect(questionSetIssues({ ...valid, gradeLevel: 9 })).not.toEqual([])
  })

  it('toPlayable drops the answer key', () => {
    const playable = toPlayable(parseQuestionSet(valid))
    expect('answerIndex' in playable.questions[0]).toBe(false)
  })
})
