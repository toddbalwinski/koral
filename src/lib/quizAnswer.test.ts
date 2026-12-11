import { describe, expect, it } from 'vitest'
import {
  blankFill,
  checkAnswer,
  choiceClass,
  feedbackLine,
  isChecked,
  moveItem,
  progressStepClass,
  shownAnswer,
  startingList,
} from '@/lib/quizAnswer'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

const choice: PlayableQuestion = { id: 'c', prompt: 'The cat ___.', choices: ['sat', 'ran'] }
const typed: PlayableQuestion = { id: 't', type: 'text', prompt: 'A ___', choices: [] }
const multi: PlayableQuestion = { id: 'm', type: 'multi', prompt: 'Even?', choices: ['1', '2'] }
const match: PlayableQuestion = {
  id: 'x',
  type: 'match',
  prompt: 'M',
  lefts: ['a', 'b'],
  choices: [],
}
const input = { picks: [], order: [], matches: [], typed: '' }
const result = (extra: Partial<AnswerResult>): AnswerResult => ({
  questionId: 'q',
  chosenIndex: null,
  isCorrect: false,
  correctIndex: null,
  points: 0,
  ...extra,
})

describe('quizAnswer', () => {
  it('knows which questions answer with Check, and how list questions start', () => {
    expect([choice, typed, multi, match].map(isChecked)).toEqual([false, true, true, true])
    expect(startingList(match)).toEqual(['', ''])
    expect(startingList({ ...choice, type: 'order' })).toEqual(['sat', 'ran'])
    expect(startingList(choice)).toEqual([])
  })

  it('sends a ready answer or says what is missing', () => {
    expect(checkAnswer(multi, input)).toEqual({ hint: 'Pick at least one answer.' })
    expect(checkAnswer(multi, { ...input, picks: [1] })).toEqual({ answer: { choiceIndexes: [1] } })
    expect(checkAnswer(match, { ...input, matches: ['x', ''] })).toEqual({
      hint: 'Match every item first.',
    })
    expect(checkAnswer(typed, { ...input, typed: '  ' })).toEqual({
      hint: 'Type your answer first.',
    })
    expect(checkAnswer({ ...typed, type: 'number' }, { ...input, typed: 'x' })).toEqual({
      hint: 'Type a number, like 12, 0.5 or 3/4.',
    })
    expect(checkAnswer(typed, { ...input, typed: ' cat ' })).toEqual({ answer: { text: ' cat ' } })
  })

  it('moves an item in a list', () => {
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b'])
  })

  it('fills the blank with the right answer: theirs when right, the shown one when wrong', () => {
    expect(blankFill(choice, null, '')).toBeNull()
    expect(blankFill(choice, result({ isCorrect: true, chosenIndex: 1 }), '')).toBe('ran')
    expect(blankFill(choice, result({ chosenIndex: 1, correctIndex: 0 }), '')).toBe('sat')
    expect(blankFill(typed, result({ isCorrect: true }), ' cat ')).toBe('cat')
    expect(shownAnswer(typed, result({ correctText: 'dog' }))).toBe('dog')
    expect(shownAnswer(choice, result({}))).toBeNull()
  })

  it('marks choices: right ones and wrong picks when answers show, only the pick when hidden', () => {
    const shown = result({ chosenIndex: 1, correctIndex: 0 })
    expect(choiceClass(choice, 0, [], shown)).toBe('quiz-choice quiz-choice--right')
    expect(choiceClass(choice, 1, [], shown)).toBe(
      'quiz-choice quiz-choice--picked quiz-choice--wrong',
    )
    const hidden = result({ chosenIndex: 1, isCorrect: true })
    expect(choiceClass(choice, 1, [], hidden)).toBe(
      'quiz-choice quiz-choice--picked quiz-choice--right',
    )
    expect(choiceClass(choice, 0, [], hidden)).toBe('quiz-choice')
    expect(choiceClass(multi, 1, [1], null)).toBe('quiz-choice quiz-choice--picked')
  })

  it('writes the feedback line', () => {
    expect(feedbackLine(choice, result({ isCorrect: true }))).toBe('Right!')
    expect(feedbackLine(choice, result({ chosenIndex: -1 }))).toBe("Time's up.")
    expect(feedbackLine(choice, result({ correctIndex: 0 }))).toBe('Not quite. The answer is sat.')
    expect(feedbackLine(multi, result({ correctIndexes: [1] }))).toBe(
      'Not quite. The right answers are highlighted.',
    )
  })

  it('colours the progress bar', () => {
    expect([0, 1, 2, 3].map((i) => progressStepClass(i, [true, false], 2))).toEqual([
      'quiz-progress-step quiz-progress-step--right',
      'quiz-progress-step quiz-progress-step--wrong',
      'quiz-progress-step quiz-progress-step--now',
      'quiz-progress-step',
    ])
  })
})
