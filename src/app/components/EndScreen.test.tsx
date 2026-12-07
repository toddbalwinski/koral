// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EndScreen } from '@/app/components/EndScreen'
import type { EndScreenModel } from '@/lib/endScreen'

afterEach(cleanup)

const model: EndScreenModel = {
  headline: 'You got 3 of 3 right',
  stars: 3,
  newBest: false,
  points: null,
  practice: null,
  coins: null,
  primary: 'done',
  note: null,
}

function renderEnd(playAgainLock?: string | null) {
  render(
    <EndScreen
      model={model}
      saveError={null}
      onRetrySave={vi.fn()}
      missedCount={0}
      onPractice={vi.fn()}
      onPlayAgain={vi.fn()}
      playAgainLock={playAgainLock}
      onDone={vi.fn()}
    />,
  )
}

describe('EndScreen', () => {
  it('offers Play again when the game can be played again', () => {
    renderEnd()
    expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy()
  })
  it('says why instead when out of tries', () => {
    renderEnd('No tries left')
    expect(screen.queryByRole('button', { name: 'Play again' })).toBeNull()
    expect(screen.getByText('No tries left')).toBeTruthy()
  })
})
