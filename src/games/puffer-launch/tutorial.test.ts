import { describe, expect, it } from 'vitest'
import { markTutorialSeen, tutorialSeen } from '@/games/puffer-launch/tutorial'

function memoryStore() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  }
}

describe('Puffer Launch tutorial', () => {
  it('shows until it is dismissed once', () => {
    const store = memoryStore()
    expect(tutorialSeen(store)).toBe(false)
    markTutorialSeen(store)
    expect(tutorialSeen(store)).toBe(true)
  })

  it('still shows (and never throws) when storage is missing or blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(tutorialSeen(null)).toBe(false)
    expect(tutorialSeen(blocked)).toBe(false)
    expect(() => markTutorialSeen(blocked)).not.toThrow()
  })
})
