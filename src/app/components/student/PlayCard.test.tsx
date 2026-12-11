// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PlayCard } from '@/app/components/student/PlayCard'
import type { FinishedPlay, GameInstance } from '@/lib/games'

afterEach(cleanup)

const game = { id: 'g1', title: 'Tables', template: 'fish-catch', due_at: null } as GameInstance
const best = { score: 8, total: 10 } as FinishedPlay

function renderCard(props: Partial<Parameters<typeof PlayCard>[0]> = {}) {
  const onPlay = vi.fn()
  render(
    <ul>
      <PlayCard
        game={game}
        best={null}
        bestPoints={0}
        lock={null}
        missed={[]}
        showLeaderboard={false}
        opening={null}
        onPlay={onPlay}
        onLeaderboard={() => {}}
        {...props}
      />
    </ul>,
  )
  return onPlay
}

describe('PlayCard', () => {
  it('shows an unplayed game and plays the whole game', () => {
    const onPlay = renderCard()
    expect(screen.getByText('Not played yet')).toBeTruthy()
    fireEvent.click(screen.getByText('Play'))
    expect(onPlay).toHaveBeenCalledWith()
  })

  it('shows the best score and practices the missed questions', () => {
    const onPlay = renderCard({ best, missed: ['q1', 'q2'] })
    expect(screen.getByText('Best: 8 of 10')).toBeTruthy()
    expect(screen.getByText('Play again')).toBeTruthy()
    fireEvent.click(screen.getByText('Practice 2 missed'))
    expect(onPlay).toHaveBeenCalledWith(['q1', 'q2'])
  })

  it('shows a lock in place of the button and disables the card', () => {
    renderCard({ best, lock: 'Closed' })
    expect(screen.getByText('Closed').className).toBe('play-card-lock')
    expect((screen.getByRole('button', { name: /Tables/ }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })
})
