// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvatarEditor } from '@/app/components/AvatarEditor'
import { ACCESSORIES, PATTERNS, SPECIES, SWATCHES, validAvatar } from '@/lib/avatars'
import type { Avatar } from '@/lib/avatars'

afterEach(cleanup)

const start: Avatar = { species: 'tang', colour: '#3b82f6', pattern: 'plain', accessory: null }

describe('AvatarEditor', () => {
  it('offers every species, colour, pattern and accessory as a labelled radio', () => {
    render(<AvatarEditor value={start} onSave={() => {}} />)
    for (const s of SPECIES)
      expect(screen.getByRole('radio', { name: new RegExp(s, 'i') })).toBeDefined()
    for (const c of SWATCHES) expect(screen.getByRole('radio', { name: c.name })).toBeDefined()
    for (const p of PATTERNS)
      expect(screen.getByRole('radio', { name: new RegExp(`^${p}$`, 'i') })).toBeDefined()
    expect(screen.getByRole('radio', { name: 'None' })).toBeDefined()
    for (const a of ACCESSORIES) {
      expect(
        screen.getByRole('radio', { name: new RegExp(a.replace('-', ' '), 'i') }),
      ).toBeDefined()
    }
  })

  it('saves what was picked, as a valid avatar', () => {
    const onSave = vi.fn()
    render(<AvatarEditor value={start} onSave={onSave} />)
    fireEvent.click(screen.getByRole('radio', { name: 'Pufferfish' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Pink' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Spots' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Crown' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save my fish' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    const saved = onSave.mock.calls[0][0]
    expect(saved).toEqual({
      species: 'pufferfish',
      colour: '#ec4899',
      pattern: 'spots',
      accessory: 'crown',
    })
    expect(validAvatar(saved)).toBe(true)
  })

  it('can go back to no accessory', () => {
    const onSave = vi.fn()
    render(<AvatarEditor value={{ ...start, accessory: 'crown' }} onSave={onSave} />)
    fireEvent.click(screen.getByRole('radio', { name: 'None' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save my fish' }))
    expect(onSave.mock.calls[0][0].accessory).toBeNull()
  })
})
