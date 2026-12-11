// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { QuestionSetDraft } from '@/lib/questionSetDraft'

// The worksheet panel asks for the teacher's draft allowance when it opens; no allowance is fine here.
vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: async () => ({ data: null, error: null }) },
}))
afterEach(cleanup)
beforeAll(() => {
  // jsdom has no <dialog> methods or scrolling.
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
  Element.prototype.scrollIntoView = () => {}
})

const { QuestionBuilder } = await import('@/app/components/teacher/QuestionBuilder')
const { emptyDraft } = await import('@/lib/questionSetDraft')

function Harness({
  initial,
  errors = new Map(),
  signal = 0,
}: {
  initial: QuestionSetDraft
  errors?: Map<string, string>
  signal?: number
}) {
  const [draft, setDraft] = useState(initial)
  return (
    <QuestionBuilder
      heading="Write questions"
      draft={draft}
      onChange={setDraft}
      errors={errors}
      focusErrorsSignal={signal}
      primaryLabel="Save"
      onPrimary={() => {}}
      onClose={() => {}}
    />
  )
}

function promptBox(n: number) {
  // The label also holds any error under the box.
  return screen.getByLabelText(new RegExp(`^Question ${n}($|[A-Z])`), {
    selector: 'input',
  }) as HTMLInputElement
}

describe('QuestionBuilder', () => {
  it('moves from the question to its first choice on Enter', () => {
    render(<Harness initial={{ ...emptyDraft(4), title: 'Set' }} />)
    fireEvent.keyDown(promptBox(1), { key: 'Enter' })
    expect(document.activeElement?.id).toMatch(/-choice-0$/)
  })

  it('opens a new question on Enter in an empty last choice, and counts ready questions', () => {
    render(<Harness initial={{ ...emptyDraft(4), title: 'Set' }} />)
    expect(screen.getByText('0 of 1 ready')).toBeTruthy()
    const choices = document.querySelectorAll<HTMLInputElement>('input[id*="-choice-"]')
    fireEvent.keyDown(choices[choices.length - 1], { key: 'Enter' })
    expect(screen.getByText('0 of 2 ready')).toBeTruthy()
    expect(document.activeElement).toBe(promptBox(2))
    // Only the new question is open.
    expect(screen.queryByLabelText('Question 1', { selector: 'input' })).toBeNull()
  })

  it('adds, moves and removes questions from their card tools', () => {
    render(<Harness initial={{ ...emptyDraft(4), title: 'Set' }} />)
    fireEvent.click(screen.getByText('+ True/false'))
    fireEvent.change(promptBox(2), { target: { value: 'Fish swim' } })
    fireEvent.click(screen.getByLabelText('Move question 2 up'))
    expect(screen.getAllByText('Fish swim')[0].closest('li')?.textContent).toContain('1')
    fireEvent.click(screen.getByLabelText('Remove question 2'))
    expect(screen.getByText('0 of 1 ready')).toBeTruthy()
    expect((screen.getByLabelText('Remove question 1') as HTMLButtonElement).disabled).toBe(true)
  })

  it('switches the question type and shows its help', () => {
    render(<Harness initial={{ ...emptyDraft(4), title: 'Set' }} />)
    fireEvent.change(screen.getByLabelText('Question type'), { target: { value: 'number' } })
    expect(screen.getByText(/Students type a number/)).toBeTruthy()
  })

  it('says how many questions to fix and marks them in the list', () => {
    const errors = new Map([['q0.prompt', 'Write the question.']])
    render(<Harness initial={{ ...emptyDraft(4), title: 'Set' }} errors={errors} signal={1} />)
    expect(screen.getByRole('alert').textContent).toBe('Fix the question marked in the list.')
    expect(screen.getAllByText('Fix this question').length).toBeGreaterThan(0)
    expect(screen.getByText('Write the question.')).toBeTruthy()
    expect(promptBox(1).getAttribute('aria-invalid')).toBe('true')
  })

  it('opens one adding panel at a time', () => {
    render(<Harness initial={{ ...emptyDraft(4), title: 'Set' }} />)
    const sheet = screen.getByText('Import from a spreadsheet')
    fireEvent.click(sheet)
    expect(sheet.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByText('From a worksheet'))
    expect(sheet.getAttribute('aria-expanded')).toBe('false')
  })
})
