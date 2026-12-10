// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QuestionBankPicker } from '@/app/components/teacher/QuestionBankPicker'
import type * as questionBank from '@/lib/questionBank'
import type { BankQuestion } from '@/lib/questionBank'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const question: BankQuestion = {
  id: 'b1',
  gradeLevel: 4,
  subject: 'math',
  topic: 'Fractions (SOL 4.NS)',
  prompt: 'What is 1/2 + 1/4?',
  choices: ['3/4', '2/6', '1/8'],
  answerIndex: 0,
  answer: null,
}

vi.mock('@/lib/questionBank', async (importOriginal) => ({
  ...(await importOriginal<typeof questionBank>()),
  listQuestionBank: () => Promise.resolve([question]),
}))
afterEach(cleanup)

describe('QuestionBankPicker', () => {
  it('closes after adding questions (D9)', async () => {
    const onAdd = vi.fn()
    const onClose = vi.fn()
    render(
      <QuestionBankPicker initialGrade={4} onAdd={onAdd} onAddSaved={vi.fn()} onClose={onClose} />,
    )
    fireEvent.click(await screen.findByRole('checkbox', { name: /1\/2 \+ 1\/4/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Add 1 question to my set' }))
    expect(onAdd).toHaveBeenCalledWith([question])
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
