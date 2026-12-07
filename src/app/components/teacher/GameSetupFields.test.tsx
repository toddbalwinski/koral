// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { GameSetupFields } from '@/app/components/teacher/GameSetupFields'
import { TemplatePicker } from '@/app/components/teacher/TemplatePicker'
import { defaultGameSetup } from '@/lib/gamePresets'
import type { GameSetup } from '@/lib/gamePresets'
import type { GameTemplateId } from '@/lib/types'

// context/game-design.md §8-§10. The form section shared by the new and edit game forms.
afterEach(cleanup)

let latest: GameSetup
/** Keeps the harness's latest value for assertions (outside the component, for the hooks rules). */
function record(value: GameSetup) {
  latest = value
}

function Harness({ template = 'target-shoot' }: { template?: GameTemplateId }) {
  const [value, setValue] = useState(() => defaultGameSetup(template))
  const change = (next: GameSetup) => {
    record(next)
    setValue(next)
  }
  return <GameSetupFields template={template} value={value} onChange={change} dueAt={null} />
}

/** Renders the harness and starts `latest` at the form's default. */
function renderHarness(template: GameTemplateId = 'target-shoot') {
  record(defaultGameSetup(template))
  return render(<Harness template={template} />)
}

const preset = (name: RegExp) => screen.getByRole('button', { name })
const pressed = () =>
  screen
    .getAllByRole('button', { pressed: true })
    .map((b) => b.textContent)
    .join()
const summary = () => screen.getByTestId('game-summary').textContent

describe('GameSetupFields', () => {
  it('starts on Standard: a 30 s timer, finish the game', () => {
    renderHarness()
    expect(pressed()).toMatch(/Standard/)
    expect(latest.settings.timeLimitSeconds).toBe(30)
    expect(latest.goal).toEqual({ percent: null, finishPercent: 50 })
    expect(summary()).toBe(
      'Students get 30 seconds per question, and they meet the goal by finishing the game.',
    )
  })

  it('applies a preset when its button is pressed', () => {
    renderHarness()
    fireEvent.click(preset(/Challenge/))
    expect(pressed()).toMatch(/Challenge/)
    expect([latest.settings.timeLimitSeconds, latest.settings.speedBonus]).toEqual([15, true])
    expect(summary()).toMatch(
      /^Students get 15 seconds per question, faster answers earn more points/,
    )
  })

  it('shows Custom when a knob under More options changes', () => {
    renderHarness()
    fireEvent.change(screen.getByLabelText(/Time per question/), { target: { value: '20' } })
    expect(screen.queryAllByRole('button', { pressed: true })).toHaveLength(0)
    expect(screen.getByText(/Custom/)).toBeTruthy()
    expect(latest.settings.timeLimitSeconds).toBe(20)
    // Picking a preset again replaces the custom knob.
    fireEvent.click(preset(/Standard/))
    expect(latest.settings.timeLimitSeconds).toBe(30)
  })

  it('keeps More options collapsed by default, and keeps its values when closed', () => {
    renderHarness()
    const more = screen.getByText('More options').closest('details')!
    expect(more.open).toBe(false)
    more.open = true
    fireEvent.click(within(more).getByLabelText(/Shuffle the order of questions/))
    more.open = false
    expect(latest.settings.shuffleQuestions).toBe(true)
    expect(
      (within(more).getByLabelText(/Shuffle the order of questions/) as HTMLInputElement).checked,
    ).toBe(true)
    // Shuffling isn't a preset knob.
    expect(pressed()).toMatch(/Standard/)
  })

  it('sets a percent goal and says so in the summary', () => {
    renderHarness()
    fireEvent.change(screen.getByLabelText(/^Goal/), { target: { value: '80' } })
    expect(latest.goal.percent).toBe(80)
    expect(summary()).toMatch(/they need 80% correct to meet the goal\.$/)
  })

  it('asks how far a Reef Runner play must get only when lives are on', () => {
    renderHarness('reef-runner')
    const share = screen.getByLabelText(/Counts as finished/)
    fireEvent.change(share, { target: { value: '75' } })
    expect(latest.goal.finishPercent).toBe(75)
    expect(summary()).toMatch(/getting through at least three quarters of the questions\.$/)
    fireEvent.change(screen.getByLabelText(/^Lives/), { target: { value: 'off' } })
    expect(screen.queryByLabelText(/Counts as finished/)).toBeNull()
  })

  it('shows the endless star target only for endless games', () => {
    renderHarness('reef-runner')
    expect(screen.queryByLabelText(/3 stars/)).toBeNull()
    fireEvent.change(screen.getByLabelText(/After the last question/), {
      target: { value: 'endless' },
    })
    fireEvent.change(screen.getByLabelText(/3 stars/), { target: { value: '3' } })
    expect(latest.endlessStarRounds).toBe(3)
  })
})

describe('TemplatePicker', () => {
  it('shows each game with its cover, description, and question types, and picks one', () => {
    let picked: GameTemplateId = 'target-shoot'
    render(<TemplatePicker value={picked} onChange={(id) => (picked = id)} />)
    const reef = screen.getByRole('radio', { name: /Reef Runner/ })
    const card = reef.closest('label')!
    expect(card.querySelector('svg.template-card-cover')).not.toBeNull()
    expect(card.textContent).toMatch(/Swim the turtle/)
    expect(card.textContent).toMatch(/Multiple choice, true\/false, fill in the blank/)
    fireEvent.click(reef)
    expect(picked).toBe('reef-runner')
    expect(screen.getAllByRole('radio')).toHaveLength(10)
  })
})
