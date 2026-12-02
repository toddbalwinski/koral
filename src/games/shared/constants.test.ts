import { afterEach, describe, expect, it, vi } from 'vitest'
import { contrastStroke, gameFont, strongColours } from '@/games/shared/constants'
import { FONT_STACKS } from '@/lib/display'

describe('reading options in games', () => {
  afterEach(() => vi.unstubAllGlobals())

  function withOptions(dataset: Record<string, string>) {
    vi.stubGlobal('document', { documentElement: { dataset } })
  }

  it('uses the game font unless a reading font is chosen', () => {
    withOptions({})
    expect(gameFont()).toContain('ui-rounded')
    withOptions({ font: 'easy' })
    expect(gameFont()).toBe(FONT_STACKS.easy)
    withOptions({ font: 'dyslexic' })
    expect(gameFont()).toBe(FONT_STACKS.dyslexic)
  })

  it('reads strong colours from the page', () => {
    withOptions({ contrast: 'high' })
    expect(strongColours()).toBe(true)
    withOptions({})
    expect(strongColours()).toBe(false)
  })
})

describe('contrastStroke()', () => {
  it('outlines light text dark and dark text light', () => {
    expect(contrastStroke('#ffffff')).toBe('#000d1a')
    expect(contrastStroke('#fff')).toBe('#000d1a')
    expect(contrastStroke('#062c55')).toBe('#ffffff')
    expect(contrastStroke('white')).toBe('#000d1a')
  })
})
