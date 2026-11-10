// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ShopDialog } from '@/app/components/ShopDialog'

// context/game-design.md §12-§13.
afterEach(cleanup)

// jsdom has no <dialog> methods.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}

function renderShop(owned: string[] = [], equipped: Record<string, string> = {}, balance = 45) {
  const onBuy = vi.fn()
  const onEquip = vi.fn()
  render(
    <ShopDialog
      balance={balance}
      owned={new Set(owned)}
      equipped={equipped}
      busy={false}
      error={null}
      onBuy={onBuy}
      onEquip={onEquip}
      onClose={() => {}}
    />,
  )
  return { onBuy, onEquip }
}
const card = (name: string) => screen.getByText(name).closest('li')!

describe('ShopDialog', () => {
  it('shows the coins the student has', () => {
    renderShop()
    expect(screen.getByText(/You have 45 coins/)).toBeTruthy()
  })

  it('buys an item the student can afford', () => {
    const { onBuy } = renderShop()
    fireEvent.click(within(card('Pink bubbles')).getByRole('button', { name: /Buy for 40/ }))
    expect(onBuy).toHaveBeenCalledWith('burst-pink')
  })

  it('shows only the price, disabled, for an item the student can’t afford yet', () => {
    renderShop()
    const button = within(card('Galaxy shell')).getByRole('button', { name: /100 coins/ })
    expect((button as HTMLButtonElement).disabled).toBe(true)
  })

  it('wears owned items and can go back to the classic look', () => {
    const { onEquip } = renderShop(['burst-pink', 'burst-gold'], { 'fish-burst': 'burst-pink' })
    expect(within(card('Pink bubbles')).getByRole('button', { name: /Wearing/ })).toBeTruthy()
    fireEvent.click(within(card('Gold bubbles')).getByRole('button', { name: /^Wear$/ }))
    expect(onEquip).toHaveBeenCalledWith('fish-burst', 'burst-gold')
    fireEvent.click(within(card('Classic catch bubbles')).getByRole('button', { name: /^Wear$/ }))
    expect(onEquip).toHaveBeenCalledWith('fish-burst', null)
  })

  it('never uses urgency or chance words (game-design §13)', () => {
    renderShop()
    const text = document.body.textContent!.toLowerCase()
    for (const word of ['limited', 'only today', 'rare', 'mystery', 'random', 'hurry', 'almost'])
      expect(text, word).not.toContain(word)
  })
})
