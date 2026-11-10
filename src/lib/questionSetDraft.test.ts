import { describe, expect, it } from 'vitest'
import {
  dropBlankQuestions,
  emptyDraft,
  emptyQuestion,
  questionNeeds,
  questionsWithIssues,
} from '@/lib/questionSetDraft'

describe('questionNeeds', () => {
  const q = (prompt: string, choices: string[], answerIndex: number | null) => ({
    ...emptyQuestion(),
    prompt,
    choices,
    answerIndex,
  })

  it('walks a question through what it still needs', () => {
    expect(questionNeeds(emptyQuestion())).toBe('Not started')
    expect(questionNeeds(q('', ['4', ''], null))).toBe('Needs a question')
    expect(questionNeeds(q('2 + 2?', ['4', ''], 0))).toBe('Needs 2 choices')
    expect(questionNeeds(q('2 + 2?', ['4', '5'], null))).toBe('Pick the right answer')
    expect(questionNeeds(q('2 + 2?', ['4', '5', ''], 2))).toBe('Pick the right answer')
    expect(questionNeeds(q('2 + 2?', ['4', '5'], 0))).toBeNull()
  })
})

describe('questionsWithIssues', () => {
  it('reads question indexes from issue keys and ignores set-level keys', () => {
    expect([...questionsWithIssues(['title', 'q0.prompt', 'q3.choice1', 'q3.answer'])]).toEqual([
      0, 3,
    ])
  })
})

describe('dropBlankQuestions', () => {
  it('drops untouched questions but never empties the set', () => {
    const blank = emptyDraft(4)
    expect(dropBlankQuestions(blank)).toBe(blank)
    const typed = { ...emptyQuestion(), prompt: '2 + 2?' }
    const draft = { ...blank, questions: [typed, emptyQuestion()] }
    expect(dropBlankQuestions(draft).questions).toEqual([typed])
    const full = { ...blank, questions: [typed] }
    expect(dropBlankQuestions(full)).toBe(full)
  })
})
