import { describe, expect, it, vi } from 'vitest'
import { ambientBudget, growRect, insideRect } from '@/games/reef-world/ambient'
import { createFrameGuard } from '@/games/reef-world/frameGuard'

describe('ambientBudget', () => {
  it('is smaller in low-detail mode on every field', () => {
    const low = ambientBudget(true, false)
    const full = ambientBudget(false, false)
    for (const k of ['fish', 'bubbles', 'plankton'] as const) expect(low[k]).toBeLessThan(full[k])
  })

  it('is almost nothing for reduced motion, even at full detail', () => {
    const reduced = ambientBudget(false, true)
    for (const k of ['fish', 'bubbles', 'plankton'] as const)
      expect(reduced[k]).toBeLessThanOrEqual(2)
  })
})

describe('view rectangles', () => {
  const view = { x: 100, y: 100, w: 1000, h: 500 }
  it('grows by a fraction of its size on every side', () => {
    expect(growRect(view, 0.2)).toEqual({ x: -100, y: 0, w: 1400, h: 700 })
  })
  it('says whether a point is inside', () => {
    expect(insideRect(view, 100, 100)).toBe(true)
    expect(insideRect(view, 1099, 599)).toBe(true)
    expect(insideRect(view, 1101, 300)).toBe(false)
    expect(insideRect(view, 500, 99)).toBe(false)
  })
})

describe('frame guard', () => {
  it('fires once after 60 slow frames', () => {
    const slow = vi.fn()
    const guard = createFrameGuard(slow)
    for (let i = 0; i < 59; i++) guard.tick(50)
    expect(slow).not.toHaveBeenCalled()
    for (let i = 0; i < 200; i++) guard.tick(50)
    expect(slow).toHaveBeenCalledTimes(1)
  })

  it('never fires on fast frames', () => {
    const slow = vi.fn()
    const guard = createFrameGuard(slow)
    for (let i = 0; i < 600; i++) guard.tick(16.7)
    expect(slow).not.toHaveBeenCalled()
  })

  it('judges the average of 60 frames, so one hitch does not trigger it', () => {
    const slow = vi.fn()
    const guard = createFrameGuard(slow)
    for (let round = 0; round < 5; round++) {
      guard.tick(400)
      for (let i = 0; i < 59; i++) guard.tick(16.7)
    }
    expect(slow).not.toHaveBeenCalled()
  })
})
