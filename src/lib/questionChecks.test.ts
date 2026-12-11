import { describe, expect, it } from 'vitest'
import { distinctTextIssues } from '@/lib/questionChecks'
import { LIMITS } from '@/lib/questionLimits'

const messages = { blank: 'blank', tooLong: 'long', repeated: 'same' }

function check(rows: unknown[], normalize?: (text: string) => string) {
  const found: [string, string][] = []
  distinctTextIssues(rows, 2, (key, message) => found.push([key, message]), messages, normalize)
  return found
}

describe('distinctTextIssues', () => {
  it('accepts distinct, filled, short rows', () => {
    expect(check(['a', 'b', 'c'])).toEqual([])
  })

  it('flags blanks, non-strings and over-long rows at their own index', () => {
    expect(check(['ok', '  ', 7, 'x'.repeat(LIMITS.choice + 1)])).toEqual([
      ['q2.choice1', 'blank'],
      ['q2.choice2', 'blank'],
      ['q2.choice3', 'long'],
    ])
  })

  it('compares by answerKey by default (spaces and case)', () => {
    expect(check(['Big  Dog', 'big dog'])).toEqual([['q2.choice1', 'same']])
  })

  it('uses the given normalizer', () => {
    expect(check(['a b', 'a  b'], (t) => t)).toEqual([])
  })
})
