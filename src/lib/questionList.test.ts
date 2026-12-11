import { describe, expect, it } from 'vitest'
import { kindNote } from '@/lib/questionKinds'
import {
  arrowAfterMove,
  builderAlert,
  finishQuestionAt,
  moveQuestionAt,
  removeQuestionAt,
  topicSuggestions,
} from '@/lib/questionList'
import { emptyQuestion } from '@/lib/questionSetDraft'
import type { DraftQuestion } from '@/lib/questionSetDraft'

function question(prompt: string, extra: Partial<DraftQuestion> = {}): DraftQuestion {
  return { ...emptyQuestion(), prompt, ...extra }
}

const [a, b, c] = [question('a'), question('b'), question('c')]
const prompts = (qs: DraftQuestion[]) => qs.map((q) => q.prompt)

describe('questionList', () => {
  it('moves a question up or down', () => {
    expect(prompts(moveQuestionAt([a, b, c], 2, -1))).toEqual(['a', 'c', 'b'])
    expect(prompts(moveQuestionAt([a, b, c], 0, 1))).toEqual(['b', 'a', 'c'])
  })

  it('keeps focus on the pressed arrow unless it reached the end', () => {
    expect(arrowAfterMove(1, 3, -1)).toBe('up')
    expect(arrowAfterMove(0, 3, -1)).toBe('down')
    expect(arrowAfterMove(1, 3, 1)).toBe('down')
    expect(arrowAfterMove(2, 3, 1)).toBe('up')
  })

  it('removes a question and opens the one after it, else the one before', () => {
    expect(prompts(removeQuestionAt([a, b, c], 1).remaining)).toEqual(['a', 'c'])
    expect(removeQuestionAt([a, b, c], 1).neighbour).toBe(c)
    expect(removeQuestionAt([a, b, c], 2).neighbour).toBe(b)
    expect(removeQuestionAt([a], 0).neighbour).toBeUndefined()
  })

  it('finishes a question: drops the empty last row and opens or adds the next', () => {
    const open = question('x', { choices: ['1', '2', ''] })
    const toNext = finishQuestionAt([open, b], 0, { dropEmptyRow: true })
    expect(toNext.questions[0].choices).toEqual(['1', '2'])
    expect(toNext.next).toBe(b)
    const added = finishQuestionAt([open], 0, { dropEmptyRow: false })
    expect(added.questions).toHaveLength(2)
    expect(added.questions[0].choices).toEqual(['1', '2', ''])
    expect(added.next).toBe(added.questions[1])
  })

  it('suggests each skill once, trimmed, in first-use order', () => {
    const qs = [question('1', { topic: ' Fractions ' }), question('2', { topic: '' })]
    expect(topicSuggestions([...qs, question('3', { topic: 'Fractions' })])).toEqual(['Fractions'])
  })

  it('writes the alert: the server error, or what to fix', () => {
    expect(builderAlert('Network down', 2)).toBe('Network down')
    expect(builderAlert(null, 1)).toBe('Fix the question marked in the list.')
    expect(builderAlert(null, 3)).toBe('Fix the 3 questions marked in the list.')
    expect(builderAlert(null, 0)).toBe('Fix the highlighted problem to save.')
  })

  it('has a help line for each question type', () => {
    expect(kindNote('number')).toMatch(/type a number/)
    expect(kindNote('tf')).toMatch(/correct answer/)
  })
})
