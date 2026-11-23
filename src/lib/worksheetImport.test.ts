import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const { worksheetDrafts } = await import('@/lib/worksheetImport')

const item = (prompt: string, answer: string, wrong: string[] = [], check = '') => ({
  prompt,
  answer,
  wrong,
  explanation: `Because ${answer}.`,
  check,
})

describe('worksheetDrafts', () => {
  it('turns each kind of row into the matching question, keeping explanations', () => {
    const { questions, skipped, checks } = worksheetDrafts([
      item('Question 1: 7 x 8?', '56', ['54', '58']),
      item('The sun is a star.', 'True', ['False']),
      item('___ is the red planet.', 'Mars'),
      item('Half of 9?', '9/2', [], 'answer key unreadable'),
    ])
    expect(skipped).toEqual([])
    expect(questions.map((q) => q.type)).toEqual(['choice', 'choice', 'text', 'number'])
    expect(questions[0].prompt).toBe('Question 1: 7 x 8?')
    expect(questions[0].choices[questions[0].answerIndex!]).toBe('56')
    expect(questions[1].choices).toEqual(['True', 'False'])
    expect(questions[2].explanation).toBe('Because Mars.')
    expect(checks).toEqual([{ prompt: 'Half of 9?', check: 'answer key unreadable' }])
  })

  it('skips rows that cannot be a question and keeps the rest lined up', () => {
    const { questions, skipped } = worksheetDrafts([
      item('Name a mammal.', 'dog'),
      item('2 + 2?', '4', ['3', '5']),
    ])
    expect(skipped.map((s) => s.row)).toEqual([1])
    expect(questions).toHaveLength(1)
    expect(questions[0].explanation).toBe('Because 4.')
  })
})
