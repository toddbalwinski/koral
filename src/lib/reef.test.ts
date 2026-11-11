import { describe, expect, it } from 'vitest'
import { REEF_ITEMS, REEF_THRESHOLDS, nextReefItem, reefItemsFor } from '@/lib/reef'

describe('class reef', () => {
  it('unlocks items at the same thresholds as the server', () => {
    expect([0, 0.49, 0.5, 1.5, 2.9, 15, 99].map(reefItemsFor)).toEqual([0, 0, 1, 3, 4, 12, 12])
    expect(REEF_ITEMS).toHaveLength(REEF_THRESHOLDS.length)
  })

  it('names the next item and what it needs, until the reef is complete', () => {
    expect(nextReefItem(0)).toEqual({ name: 'Seagrass', at: 0.5 })
    expect(nextReefItem(3)).toEqual({ name: 'Starfish', at: 2 })
    expect(nextReefItem(12)).toBeNull()
  })
})
