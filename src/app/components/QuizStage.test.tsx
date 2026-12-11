// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AnswerResult, AnswerSubmission, PlayableQuestion } from '@/lib/types'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/games/sound', () => ({ playSound: () => {} }))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const { QuizStage } = await import('@/app/components/QuizStage')

function graded(extra: Partial<AnswerResult> = {}): AnswerResult {
  return {
    questionId: 'q',
    chosenIndex: null,
    isCorrect: true,
    correctIndex: null,
    points: 100,
    ...extra,
  }
}

function setup(
  questions: PlayableQuestion[],
  answer: (a: AnswerSubmission) => AnswerResult = () => graded(),
  timeLimitSeconds: number | null = null,
) {
  const onAnswer = vi.fn((a: AnswerSubmission) => Promise.resolve(answer(a)))
  const onComplete = vi.fn()
  render(
    <QuizStage
      questionSet={{ version: 1, title: 'Set', gradeLevel: 4, questions }}
      timeLimitSeconds={timeLimitSeconds}
      onAnswer={onAnswer}
      onComplete={onComplete}
    />,
  )
  return { onAnswer, onComplete }
}

const choice: PlayableQuestion = { id: 'c', prompt: '2 + 2?', choices: ['3', '4', '5'] }

describe('QuizStage', () => {
  it('answers a choice on tap, marks a wrong pick and the right answer, then finishes', async () => {
    const { onAnswer, onComplete } = setup([choice], () =>
      graded({ chosenIndex: 0, isCorrect: false, correctIndex: 1, explanation: 'Count on.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /3$/ }))
    await screen.findByText('Not quite. The answer is 4.')
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ questionId: 'c', choiceIndex: 0 })
    expect(screen.getByRole('button', { name: /3$/ }).className).toBe(
      'quiz-choice quiz-choice--picked quiz-choice--wrong',
    )
    expect(screen.getByRole('button', { name: /4$/ }).className).toBe(
      'quiz-choice quiz-choice--right',
    )
    expect(screen.getByText('Count on.')).toBeTruthy()
    fireEvent.click(screen.getByText('Finish'))
    expect(onComplete).toHaveBeenCalledWith({ score: 0, total: 1 })
  })

  it('answers with keys 1-4 and fills the blank with a right answer', async () => {
    const blank: PlayableQuestion = {
      id: 'b',
      type: 'blank',
      prompt: 'The cat ___.',
      choices: ['sat', 'ran'],
    }
    const { onAnswer } = setup([blank], () => graded({ chosenIndex: 1 }))
    fireEvent.keyDown(window, { code: 'Digit2' })
    await screen.findByText('Right!')
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ choiceIndex: 1 })
    expect(document.querySelector('.quiz-blank--filled')?.textContent).toBe('ran')
  })

  it('asks for a typed answer, then a number, before checking', async () => {
    const number: PlayableQuestion = { id: 'n', type: 'number', prompt: 'Half?', choices: [] }
    const { onAnswer } = setup([number], () => graded({ isCorrect: false, correctText: '1/2' }))
    fireEvent.click(screen.getByText('Check'))
    expect(screen.getByText('Type your answer first.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Your number'), { target: { value: 'half' } })
    fireEvent.click(screen.getByText('Check'))
    expect(screen.getByText('Type a number, like 12, 0.5 or 3/4.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Your number'), { target: { value: '0.5' } })
    fireEvent.click(screen.getByText('Check'))
    await screen.findByText('Not quite. The answer is 1/2.')
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ text: '0.5' })
    expect(screen.getByLabelText('Your number').className).toBe('quiz-input quiz-input--wrong')
  })

  it('collects pick-all answers and highlights the right ones', async () => {
    const multi: PlayableQuestion = {
      id: 'm',
      type: 'multi',
      prompt: 'Even?',
      choices: ['1', '2', '4'],
    }
    const { onAnswer } = setup([multi], () => graded({ isCorrect: false, correctIndexes: [1, 2] }))
    fireEvent.click(screen.getByText('Check'))
    expect(screen.getByText('Pick at least one answer.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /2$/ }))
    expect(screen.getByRole('button', { name: /2$/ }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByText('Check'))
    await screen.findByText('Not quite. The right answers are highlighted.')
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ choiceIndexes: [1] })
    expect(screen.getByRole('button', { name: /4$/ }).className).toBe(
      'quiz-choice quiz-choice--right',
    )
  })

  it('reorders items and sends the list', async () => {
    const order: PlayableQuestion = {
      id: 'o',
      type: 'order',
      prompt: 'Order',
      choices: ['b', 'a', 'c'],
    }
    const { onAnswer } = setup([order])
    fireEvent.click(screen.getByLabelText('Move a up'))
    fireEvent.click(screen.getByText('Check'))
    await screen.findByText('Right!')
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ list: ['a', 'b', 'c'] })
  })

  it('asks for every match, then sends them', async () => {
    const match: PlayableQuestion = {
      id: 'x',
      type: 'match',
      prompt: 'Match',
      lefts: ['cat', 'dog'],
      choices: ['woof', 'meow'],
    }
    const { onAnswer } = setup([match])
    fireEvent.change(screen.getByLabelText('Match for cat'), { target: { value: 'meow' } })
    fireEvent.click(screen.getByText('Check'))
    expect(screen.getByText('Match every item first.')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Match for dog'), { target: { value: 'woof' } })
    fireEvent.click(screen.getByText('Check'))
    await screen.findByText('Right!')
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ list: ['meow', 'woof'] })
  })

  it('answers -1 when the time runs out, and keeps the question when saving fails', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] })
    const { onAnswer } = setup(
      [choice, choice],
      () => graded({ chosenIndex: -1, isCorrect: false }),
      2,
    )
    expect(screen.getByText('2 s')).toBeTruthy()
    await act(async () => {
      vi.advanceTimersByTime(2100)
    })
    await waitFor(() => expect(screen.getByText("Time's up.")).toBeTruthy())
    expect(onAnswer.mock.calls[0][0]).toMatchObject({ choiceIndex: -1 })
    vi.useRealTimers()
    fireEvent.click(screen.getByText('Next question'))
    expect(screen.getByText('Question 2 of 2')).toBeTruthy()
    onAnswer.mockImplementationOnce(() => Promise.reject(new Error('offline')))
    fireEvent.click(screen.getByRole('button', { name: /4$/ }))
    await screen.findByText("Oops! That didn't go through. Try again.")
  })
})
