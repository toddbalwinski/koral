import { describe, expect, it } from 'vitest'
import {
  answerKey,
  correctAnswerText,
  gradeAnswer,
  parseNumber,
  revealFor,
  sameNumber,
} from '@/lib/grading'
import type { Question } from '@/lib/types'

describe('answerKey', () => {
  it('ignores case and extra spaces', () => {
    expect(answerKey('  New   York ')).toBe('new york')
    expect(answerKey(' PARIS ')).toBe(answerKey('Paris'))
  })
})

describe('numbers', () => {
  it('reads integers, decimals, fractions, and thousands commas', () => {
    expect(parseNumber('12')).toEqual({ n: 12n, d: 1n })
    expect(parseNumber('-.5')).toEqual({ n: -5n, d: 10n })
    expect(parseNumber('5.')).toEqual({ n: 5n, d: 1n })
    expect(parseNumber(' 3/4 ')).toEqual({ n: 3n, d: 4n })
    expect(parseNumber('1,000')).toEqual({ n: 1000n, d: 1n })
    expect(parseNumber('1 000')).toEqual({ n: 1000n, d: 1n })
    expect(parseNumber('3 / 4')).toEqual({ n: 3n, d: 4n })
  })

  it('reads mixed numbers: a whole number, a space, a fraction', () => {
    expect(parseNumber('4 1/2')).toEqual({ n: 9n, d: 2n })
    expect(parseNumber(' 4  1 / 2 ')).toEqual({ n: 9n, d: 2n })
    expect(parseNumber('-2 3/4')).toEqual({ n: -11n, d: 4n })
    expect(parseNumber('1,000 1/2')).toEqual({ n: 2001n, d: 2n })
    expect(parseNumber('4 1/0')).toBeNull()
    expect(parseNumber('4 1/2 3')).toBeNull()
    expect(sameNumber('4 1/2', '9/2')).toBe(true)
    expect(sameNumber('4 1/2', '4.5')).toBe(true)
    expect(sameNumber('4 1/2', '41/2')).toBe(false)
  })

  it('rejects what is not a number', () => {
    for (const bad of ['', '.', 'abc', '1/0', '1/', '/2', '1.2.3', '--1', '3/-4']) {
      expect(parseNumber(bad), bad).toBeNull()
    }
  })

  it('compares exactly, without rounding', () => {
    expect(sameNumber('2/4', '0.5')).toBe(true)
    expect(sameNumber('1,000', '1000.0')).toBe(true)
    expect(sameNumber('-1/2', '-.5')).toBe(true)
    expect(sameNumber('1/3', '0.333')).toBe(false)
    expect(sameNumber('abc', 'abc')).toBe(false)
  })
})

describe('gradeAnswer', () => {
  const choice: Question = { id: 'a', prompt: 'p', choices: ['x', 'y'], answerIndex: 1 }
  const blank: Question = {
    id: 'b',
    type: 'blank',
    prompt: 'The cat ___.',
    choices: ['sat', 'sit'],
    answerIndex: 0,
  }
  const text: Question = {
    id: 'c',
    type: 'text',
    prompt: '___ is red.',
    answers: ['Mars', 'mars planet'],
  }
  const number: Question = { id: 'd', type: 'number', prompt: 'Half of 9?', answer: '9/2' }
  const multi: Question = {
    id: 'e',
    type: 'multi',
    prompt: 'Even?',
    choices: ['2', '3', '4'],
    answerIndexes: [0, 2],
  }

  it('grades choices by index, and a timeout is wrong', () => {
    expect(gradeAnswer(choice, { questionId: 'a', choiceIndex: 1 })).toBe(true)
    expect(gradeAnswer(blank, { questionId: 'b', choiceIndex: 0 })).toBe(true)
    expect(gradeAnswer(choice, { questionId: 'a', choiceIndex: -1 })).toBe(false)
  })

  it('grades typed words against any accepted answer', () => {
    expect(gradeAnswer(text, { questionId: 'c', text: ' MARS ' })).toBe(true)
    expect(gradeAnswer(text, { questionId: 'c', text: 'Mars  planet' })).toBe(true)
    expect(gradeAnswer(text, { questionId: 'c', text: 'Venus' })).toBe(false)
    expect(gradeAnswer(text, { questionId: 'c', choiceIndex: 0 })).toBe(false)
  })

  it('grades typed numbers by value', () => {
    expect(gradeAnswer(number, { questionId: 'd', text: '4.5' })).toBe(true)
    expect(gradeAnswer(number, { questionId: 'd', text: '4' })).toBe(false)
  })

  it('grades pick-all only when the set matches exactly', () => {
    expect(gradeAnswer(multi, { questionId: 'e', choiceIndexes: [2, 0] })).toBe(true)
    expect(gradeAnswer(multi, { questionId: 'e', choiceIndexes: [0] })).toBe(false)
    expect(gradeAnswer(multi, { questionId: 'e', choiceIndexes: [0, 1, 2] })).toBe(false)
    expect(gradeAnswer(multi, { questionId: 'e', choiceIndexes: [] })).toBe(false)
  })

  it('reveals and describes the right answer for each type', () => {
    expect(revealFor(multi).correctIndexes).toEqual([0, 2])
    expect(revealFor(text).correctText).toBe('Mars')
    expect(correctAnswerText(choice)).toBe('y')
    expect(correctAnswerText(text)).toBe('Mars or mars planet')
    expect(correctAnswerText(number)).toBe('9/2')
    expect(correctAnswerText(multi)).toBe('2, 4')
  })
})

describe('order and match', () => {
  const order: Question = {
    id: 'o',
    type: 'order',
    prompt: 'Smallest first',
    items: ['1', '5', '9'],
  }
  const match: Question = {
    id: 'm',
    type: 'match',
    prompt: 'Baby animals',
    pairs: [
      { left: 'cat', right: 'kitten' },
      { left: 'dog', right: 'puppy' },
    ],
  }

  it('are right only in exactly the right order or pairs', () => {
    expect(gradeAnswer(order, { questionId: 'o', list: ['1', '5', '9'] })).toBe(true)
    expect(gradeAnswer(order, { questionId: 'o', list: ['5', '1', '9'] })).toBe(false)
    expect(gradeAnswer(order, { questionId: 'o', list: ['1', '5'] })).toBe(false)
    expect(gradeAnswer(match, { questionId: 'm', list: ['kitten', 'puppy'] })).toBe(true)
    expect(gradeAnswer(match, { questionId: 'm', list: ['puppy', 'kitten'] })).toBe(false)
    expect(gradeAnswer(match, { questionId: 'm', choiceIndex: 0 })).toBe(false)
  })

  it('reveal the right order or pairs as words', () => {
    expect(revealFor(order).correctText).toBe('1 → 5 → 9')
    expect(correctAnswerText(match)).toBe('cat → kitten; dog → puppy')
  })
})
