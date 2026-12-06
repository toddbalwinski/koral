import { describe, expect, it } from 'vitest'
import { questionSetIssues } from '@/lib/questionSet'
import {
  addSavedQuestions,
  draftAnswer,
  draftFrom,
  draftToCandidate,
  dropBlankQuestions,
  emptyDraft,
  emptyQuestion,
  emptyTrueFalseQuestion,
  kindOf,
  questionForBank,
  questionNeeds,
  questionsWithIssues,
  rowLimits,
  withoutChoice,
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

describe('builder helpers', () => {
  const q = (over: Partial<ReturnType<typeof emptyQuestion>>) => ({ ...emptyQuestion(), ...over })

  it('removes an answer row and keeps the right answers lined up', () => {
    const multi = q({ type: 'multi', choices: ['a', 'b', 'c', 'd'], answerIndexes: [1, 3] })
    expect(withoutChoice(multi, 0)).toMatchObject({
      choices: ['b', 'c', 'd'],
      answerIndexes: [0, 2],
    })
    const choice = q({ choices: ['a', 'b', 'c'], answerIndex: 1 })
    expect(withoutChoice(choice, 1).answerIndex).toBeNull()
    expect(withoutChoice(choice, 0).answerIndex).toBe(0)
    const match = q({ type: 'match', choices: ['x', 'y', 'z'], matches: ['1', '2', '3'] })
    expect(withoutChoice(match, 1).matches).toEqual(['1', '3'])
  })

  it('treats True/False choices as their own kind, with exactly two rows', () => {
    expect(kindOf(emptyTrueFalseQuestion())).toBe('tf')
    expect(rowLimits(emptyTrueFalseQuestion())).toEqual({ min: 2, max: 2 })
    expect(rowLimits(q({ type: 'number' }))).toEqual({ min: 1, max: 1 })
  })

  it('shows the answer typed so far on a folded card', () => {
    expect(draftAnswer(q({ choices: ['3', ' 4 '], answerIndex: 1 }))).toBe('4')
    expect(draftAnswer(q({ type: 'text', choices: ['cat', '', 'kitten'] }))).toBe('cat or kitten')
    expect(draftAnswer(q({ type: 'order', choices: ['a', 'b'] }))).toBe('a → b')
    expect(draftAnswer(q({ type: 'match', choices: ['dog', ''], matches: ['bark', 'x'] }))).toBe(
      'dog → bark',
    )
  })
})

describe('the teacher bank', () => {
  const ready = {
    ...emptyQuestion(),
    prompt: 'What is 6 x 7?',
    choices: ['42', '36'],
    answerIndex: 0,
    image: 'teacher/pic.png',
    imageAlt: 'a picture',
  }

  it('saves a finished question without its picture', () => {
    const saved = questionForBank(ready)
    expect(typeof saved).toBe('object')
    expect(saved).toMatchObject({ prompt: 'What is 6 x 7?', choices: ['42', '36'], answerIndex: 0 })
    expect(saved).not.toHaveProperty('image')
  })

  it('says what an unfinished question still needs', () => {
    expect(typeof questionForBank(emptyQuestion())).toBe('string')
  })

  it('adds saved questions as new copies, skipping prompts already in the set', () => {
    const draft = { ...emptyDraft(4), questions: [{ ...ready, image: '' }] }
    const saved = questionForBank(ready)
    if (typeof saved === 'string') throw new Error(saved)
    const other = { ...saved, id: 'x', prompt: 'What is 8 x 8?' }
    const next = addSavedQuestions(draft, [saved, other])
    expect(next.questions.map((q) => q.prompt)).toEqual(['What is 6 x 7?', 'What is 8 x 8?'])
    expect(next.questions[1].original).toBeNull()
  })

  it('keeps labels when loading a set', () => {
    const draft = draftFrom(
      { version: 1, title: 'T', gradeLevel: 3, questions: [] },
      { copy: false, labels: { subject: 'science', tags: ['rocks'] } },
    )
    expect(draft).toMatchObject({ subject: 'science', tags: ['rocks'] })
  })
})
