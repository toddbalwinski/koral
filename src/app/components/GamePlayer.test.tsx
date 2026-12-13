// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GamePlayer } from '@/app/components/GamePlayer'
import type { PlayRound } from '@/lib/play'
import type { AnswerResult, AnswerSubmission, PlayableQuestionSet } from '@/lib/types'

// Written against the game overlay before it was split: a Quiz round from first answer to the
// end screen, then "Practice missed questions" with only the miss.

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/games/sound', () => ({
  isMuted: () => false,
  setMuted: vi.fn(),
  playSound: vi.fn(),
  startMusic: vi.fn(),
  stopMusic: vi.fn(),
}))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const questionSet: PlayableQuestionSet = {
  version: 1,
  title: 'Adding',
  gradeLevel: 4,
  questions: [
    { id: 'a', prompt: '1 + 1?', choices: ['2', '3'] },
    { id: 'b', prompt: '2 + 2?', choices: ['4', '5'] },
  ],
} as PlayableQuestionSet
const right: Record<string, number> = { a: 0, b: 0 }

function fakeRound(onlyIds?: string[]): PlayRound {
  return {
    saves: true,
    practice: onlyIds !== undefined,
    begin: vi.fn(),
    grade: async ({ questionId, choiceIndex }: AnswerSubmission): Promise<AnswerResult> => {
      const ok = choiceIndex === right[questionId]
      return {
        questionId,
        chosenIndex: choiceIndex ?? null,
        isCorrect: ok,
        correctIndex: right[questionId],
        points: ok ? 100 : 0,
        explanation: ok ? undefined : 'Count on.',
      } as AnswerResult
    },
    finish: async () => ({ score: 1, total: 2, stars: 1, points: 100, coinsAwarded: 3 }),
  } as unknown as PlayRound
}

async function tap(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(`^\\d?${name}$`) }))
  })
}

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}

describe('GamePlayer', () => {
  it('plays a round to the end screen, then practices only the missed question', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const newRound = vi.fn(fakeRound)
    const onSaved = vi.fn()
    render(
      <GamePlayer
        title="Adding"
        template="quiz"
        questionSet={questionSet}
        newRound={newRound}
        onSaved={onSaved}
        onClose={() => {}}
      />,
    )
    const bar = document.querySelector('.game-player-bar') as HTMLElement
    expect(within(bar).getByText(/0 \/ 2/)).toBeTruthy()
    expect(within(bar).queryByText('Preview')).toBeNull()

    // Nothing runs until Start.
    expect(newRound.mock.results[0].value.begin).not.toHaveBeenCalled()
    expect(screen.queryByText('1 + 1?')).toBeNull()
    await tap('Start')
    expect(newRound.mock.results[0].value.begin).toHaveBeenCalled()

    await tap('3') // wrong
    expect(screen.getByText('Not quite. The answer is 2.')).toBeTruthy()
    await tap('Next question')
    await tap('4') // right
    expect(within(bar).getByText(/1 \/ 2/)).toBeTruthy()
    await tap('Finish')
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(document.querySelector('.end-screen')).toBeNull() // waits for the scene's moment
    await act(async () => {
      vi.advanceTimersByTime(1200)
    })
    const end = document.querySelector('.end-screen') as HTMLElement
    expect(end).not.toBeNull()
    expect(within(end).getByText(/1 \+ 1\?/)).toBeTruthy()
    expect(within(end).getByText('Count on.')).toBeTruthy()

    await act(async () => {
      fireEvent.click(within(end).getByRole('button', { name: /Practice/ }))
    })
    expect(newRound).toHaveBeenLastCalledWith(['a'])
    expect(document.querySelector('.end-screen')).toBeNull()
    expect(screen.getByText('Question 1 of 1')).toBeTruthy()
    expect(within(bar).getByText(/0 \/ 1/)).toBeTruthy()
  })

  it('marks a preview and says how to play until the end', () => {
    render(
      <GamePlayer
        title="Adding"
        template="quiz"
        questionSet={questionSet}
        newRound={() => ({ ...fakeRound(), saves: false })}
        onClose={() => {}}
      />,
    )
    expect(screen.getByText('Preview')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect((document.querySelector('.game-player-footer') as HTMLElement).textContent).not.toBe('')
  })

  it('explains the game from the "?" button, and goes back to it', async () => {
    render(
      <GamePlayer
        title="Adding"
        template="quiz"
        questionSet={questionSet}
        newRound={fakeRound}
        onClose={() => {}}
      />,
    )
    expect(screen.queryByRole('button', { name: 'How to play' })).toBeNull()
    await tap('Start')
    await tap('How to play')
    const help = screen.getByRole('dialog', { name: 'How to play Quiz' })
    expect(within(help).getByText('2 questions')).toBeTruthy()
    await tap('Back to the game')
    expect(screen.queryByRole('dialog', { name: 'How to play Quiz' })).toBeNull()
    expect(screen.getByText('1 + 1?')).toBeTruthy()
  })
})
