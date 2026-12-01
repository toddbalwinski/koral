import { describe, expect, it } from 'vitest'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'

describe('game events', () => {
  it('delivers to subscribers until they unsubscribe', () => {
    const seen: string[] = []
    const off = onGameEvent('tour-stop', ({ name }) => seen.push(name))
    emitGameEvent('tour-stop', { name: 'Home' })
    off()
    emitGameEvent('tour-stop', { name: 'Park' })
    expect(seen).toEqual(['Home'])
  })

  it('lets a handler unsubscribe itself mid-emit without skipping the next one', () => {
    const seen: number[] = []
    const offA = onGameEvent('photo', () => {
      seen.push(1)
      offA()
    })
    const offB = onGameEvent('photo', () => seen.push(2))
    emitGameEvent('photo', null)
    emitGameEvent('photo', null)
    offB()
    expect(seen).toEqual([1, 2, 2])
  })
})
