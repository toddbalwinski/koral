import { describe, expect, it } from 'vitest'
import { GAME_TEMPLATES, isKnownTemplate, playableTemplate, templateInfo } from '@/games/templates'

describe('template lookups', () => {
  it('knows every listed template and plays it as itself', () => {
    for (const id of Object.keys(GAME_TEMPLATES)) {
      expect(isKnownTemplate(id)).toBe(true)
      expect(playableTemplate(id)).toBe(id)
    }
  })

  it('shows and plays an unknown template as Quiz, which plays every question type', () => {
    expect(isKnownTemplate('some-future-game')).toBe(false)
    expect(playableTemplate('some-future-game')).toBe('quiz')
    expect(templateInfo('some-future-game').name).toBe('Quiz')
    // Not fooled by inherited object keys.
    expect(isKnownTemplate('toString')).toBe(false)
  })
})
