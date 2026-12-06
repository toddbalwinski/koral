import { describe, expect, it } from 'vitest'
import {
  parseQuestionSet,
  playsInArcade,
  questionSetIssues,
  templateFits,
  toPlayable,
} from '@/lib/questionSet'

const valid = {
  version: 1,
  title: 'Math',
  gradeLevel: 3,
  questions: [{ id: 'a', prompt: '1+1?', choices: ['1', '2'], answerIndex: 1 }],
}

describe('questionSet', () => {
  it('accepts a valid set', () => {
    expect(questionSetIssues(valid)).toEqual([])
    expect(parseQuestionSet(valid).questions[0]).toMatchObject({ answerIndex: 1 })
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

describe('question types', () => {
  const set = (question: Record<string, unknown>) => ({
    ...valid,
    questions: [{ id: 'q', ...question }],
  })
  const blank = { type: 'blank', prompt: 'The cat ___.', choices: ['sat', 'sit'], answerIndex: 0 }
  const text = { type: 'text', prompt: '___ is red.', answers: ['Mars'] }
  const number = { type: 'number', prompt: 'Half of 9?', answer: '9/2' }
  const multi = { type: 'multi', prompt: 'Even?', choices: ['2', '3', '4'], answerIndexes: [2, 0] }

  it('accepts each type and keeps only its own keys', () => {
    for (const q of [blank, text, number, multi]) {
      expect(questionSetIssues(set({ ...q, secret: 'x' }))).toEqual([])
      expect(parseQuestionSet(set({ ...q, secret: 'x' })).questions[0]).not.toHaveProperty('secret')
    }
    expect(parseQuestionSet(set(multi)).questions[0]).toMatchObject({ answerIndexes: [0, 2] })
  })

  it('rejects what each type needs', () => {
    expect(questionSetIssues(set({ ...blank, prompt: 'No gap' }))).not.toEqual([])
    expect(questionSetIssues(set({ ...text, answers: [] }))).not.toEqual([])
    expect(questionSetIssues(set({ ...text, answers: ['Mars', ' mars '] }))).not.toEqual([])
    expect(questionSetIssues(set({ ...number, answer: 'nine' }))).not.toEqual([])
    expect(questionSetIssues(set({ ...multi, answerIndexes: [] }))).not.toEqual([])
    expect(questionSetIssues(set({ ...multi, answerIndexes: [0, 0] }))).not.toEqual([])
    expect(questionSetIssues(set({ ...text, type: 'essay' }))).not.toEqual([])
  })

  it('gives students no answers, and typed questions no choices', () => {
    const playable = toPlayable(
      parseQuestionSet({
        ...valid,
        questions: [blank, text, number, multi].map((q, i) => ({ id: `q${i}`, ...q })),
      }),
    )
    const json = JSON.stringify(playable)
    for (const key of ['answerIndex', 'answers', 'answer"', 'answerIndexes', 'Mars', '9/2']) {
      expect(json).not.toContain(key)
    }
    expect(playable.questions[1]).toEqual({
      id: 'q1',
      type: 'text',
      prompt: '___ is red.',
      choices: [],
    })
  })

  it('knows which games can play a set', () => {
    expect(playsInArcade({})).toBe(true)
    expect(playsInArcade({ type: 'blank' })).toBe(true)
    expect(playsInArcade({ type: 'text' })).toBe(false)
    expect(templateFits('target-shoot', [{}, { type: 'multi' }])).toBe(false)
    expect(templateFits('quiz', [{ type: 'multi' }])).toBe(true)
    // Typed words and numbers play in an answer panel over every arcade game but Reef Runner.
    expect(templateFits('target-shoot', [{}, { type: 'text' }, { type: 'number' }])).toBe(true)
    expect(templateFits('reef-runner', [{ type: 'number' }])).toBe(false)
    expect(templateFits('fish-catch', [{ type: 'text', image: 'a/b.png' }])).toBe(false)
  })
})

describe('explanations', () => {
  const q = { id: 'q', prompt: '1+1?', choices: ['1', '2'], answerIndex: 1 }
  const set = (extra: Record<string, unknown>) => ({ ...valid, questions: [{ ...q, ...extra }] })

  it('are optional, kept when saved, and never sent to students', () => {
    const parsed = parseQuestionSet(set({ explanation: ' One and one make two. ' }))
    expect(parsed.questions[0]).toMatchObject({ explanation: 'One and one make two.' })
    expect(JSON.stringify(toPlayable(parsed))).not.toContain('explanation')
  })

  it('are limited to 300 characters', () => {
    expect(questionSetIssues(set({ explanation: 'x'.repeat(301) }))).not.toEqual([])
  })
})

describe('order and match questions', () => {
  const order = { id: 'o', type: 'order', prompt: 'Smallest first', items: ['1', '5', '9'] }
  const match = {
    id: 'm',
    type: 'match',
    prompt: 'Baby animals',
    pairs: [
      { left: 'cat', right: 'kitten' },
      { left: 'dog', right: 'puppy' },
    ],
  }
  const set = (q: Record<string, unknown>) => ({ ...valid, questions: [q] })

  it('accept valid ones and refuse too few, blank, or repeated rows', () => {
    expect(questionSetIssues(set(order))).toEqual([])
    expect(questionSetIssues(set(match))).toEqual([])
    expect(questionSetIssues(set({ ...order, items: ['1'] }))).not.toEqual([])
    expect(questionSetIssues(set({ ...order, items: ['1', '1'] }))).not.toEqual([])
    expect(
      questionSetIssues(
        set({
          ...match,
          pairs: [
            { left: 'a', right: 'x' },
            { left: 'b', right: 'x' },
          ],
        }),
      ),
    ).not.toEqual([])
    expect(
      questionSetIssues(
        set({
          ...match,
          pairs: [
            { left: 'a', right: '' },
            { left: 'b', right: 'y' },
          ],
        }),
      ),
    ).not.toEqual([])
  })

  it('give students shuffled items and right-hand items, never the answer', () => {
    const playable = toPlayable(parseQuestionSet({ ...valid, questions: [order, match] }))
    expect([...playable.questions[0].choices].sort()).toEqual(['1', '5', '9'])
    expect(playable.questions[1].lefts).toEqual(['cat', 'dog'])
    expect([...playable.questions[1].choices].sort()).toEqual(['kitten', 'puppy'])
    const json = JSON.stringify(playable)
    expect(json).not.toContain('items')
    expect(json).not.toContain('pairs')
    expect(questionSetIssues(playable, { requireAnswers: false })).toEqual([])
  })
})
