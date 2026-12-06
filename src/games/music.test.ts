import { describe, expect, it } from 'vitest'
import { musicTheme, stepFrequency } from './music'

describe('musicTheme', () => {
  it('is the same tune every time for a game', () => {
    expect(musicTheme('FishCatch')).toEqual(musicTheme('FishCatch'))
  })

  it('gives different games different tunes', () => {
    const keys = ['FishCatch', 'TargetShoot', 'BoatRace', 'ReefRunner', 'BubblePop', 'PearlDrop']
    const tunes = new Set(keys.map((k) => JSON.stringify(musicTheme(k).steps)))
    expect(tunes.size).toBe(keys.length)
  })

  it('stays calm and in range', () => {
    for (const key of ['FishCatch', 'TargetShoot', 'x', '']) {
      const t = musicTheme(key)
      expect(t.bpm).toBeGreaterThanOrEqual(84)
      expect(t.bpm).toBeLessThanOrEqual(108)
      expect(t.steps).toHaveLength(16)
      expect(t.steps[0]).not.toBeNull()
      for (const s of t.steps) if (s !== null) expect(s >= 0 && s <= 7).toBe(true)
    }
  })
})

describe('stepFrequency', () => {
  it('climbs the pentatonic scale and wraps into the next octave', () => {
    expect(stepFrequency(440, 0)).toBe(440)
    expect(stepFrequency(440, 5)).toBeCloseTo(880)
    expect(stepFrequency(440, 3)).toBeCloseTo(440 * 2 ** (7 / 12))
  })
})
