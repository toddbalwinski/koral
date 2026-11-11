import { describe, expect, it } from 'vitest'
import { questionSetIssues } from '@/lib/questionSet'
import {
  draftFrom,
  draftToCandidate,
  dropBlankQuestions,
  emptyDraft,
  emptyQuestion,
  questionNeeds,
  questionsWithIssues,
  withType,
} from '@/lib/questionSetDraft'
import type { QuestionSet } from '@/lib/types'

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

describe('question types in the editor', () => {
  const saved: QuestionSet = {
    version: 1,
    title: 'Mixed',
    gradeLevel: 4,
    questions: [
      { id: 'a', prompt: '1+1?', choices: ['1', '2'], answerIndex: 1 },
      { id: 'b', type: 'blank', prompt: 'The cat ___.', choices: ['sat', 'sit'], answerIndex: 0 },
      {
        id: 'c',
        type: 'text',
        prompt: '___ is red.',
        answers: ['Mars'],
        explanation: 'Rusty dust.',
      },
      { id: 'd', type: 'number', prompt: 'Half of 9?', answer: '9/2' },
      { id: 'e', type: 'multi', prompt: 'Even?', choices: ['2', '3', '4'], answerIndexes: [0, 2] },
      { id: 'f', type: 'order', prompt: 'Smallest first', items: ['1', '5', '9'] },
      {
        id: 'g',
        type: 'match',
        prompt: 'Baby animals',
        pairs: [
          { left: 'cat', right: 'kitten' },
          { left: 'dog', right: 'puppy' },
        ],
      },
    ],
  }

  it('round-trips every type, keeping ids of unchanged questions', () => {
    const candidate = draftToCandidate(draftFrom(saved, { copy: false }))
    expect(questionSetIssues(candidate)).toEqual([])
    expect(candidate.questions).toEqual(saved.questions)
  })

  it('gives an edited question a new id', () => {
    const draft = draftFrom(saved, { copy: false })
    draft.questions[2] = { ...draft.questions[2], choices: ['Mars', 'the red planet'] }
    const ids = draftToCandidate(draft).questions.map((q) => q.id)
    expect(ids[2]).not.toBe('c')
    expect(ids[3]).toBe('d')
  })

  it('switches types keeping what fits', () => {
    const [choice] = draftFrom(saved, { copy: false }).questions
    const multi = withType(choice, 'multi')
    expect(multi.answerIndexes).toEqual([1])
    expect(withType(multi, 'choice').answerIndex).toBe(1)
    expect(withType(choice, 'number').choices).toEqual(['1'])
    expect(questionNeeds(withType(choice, 'text'))).toBe('Add ___ for the blank')
  })
})
