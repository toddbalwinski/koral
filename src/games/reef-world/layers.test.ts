import { describe, expect, it } from 'vitest'
import { DISTRICTS } from '@/lib/reefWorld'
import {
  WATER_THEMES,
  districtTint,
  mixColor,
  parallaxOffset,
  vertexColors,
} from '@/games/reef-world/layers'

describe('parallaxOffset', () => {
  it('is fixed at factor 0 and moves with the world at factor 1', () => {
    expect(parallaxOffset(500, 0)).toBe(500)
    expect(parallaxOffset(500, 1)).toBe(0)
    expect(parallaxOffset(500, 0.25)).toBe(375)
  })
})

describe('mixColor', () => {
  it('blends channels and keeps the ends', () => {
    expect(mixColor(0x000000, 0xffffff, 0)).toBe(0x000000)
    expect(mixColor(0x000000, 0xffffff, 1)).toBe(0xffffff)
    expect(mixColor(0xff0000, 0x0000ff, 0.5)).toBe(0x800080)
  })
})

describe('districtTint', () => {
  const home = DISTRICTS.find((d) => d.id === 'home')!
  it('leaves the classic deep water as the district colour', () => {
    expect(districtTint('deep', home.id)).toBe(home.palette.top)
  })
  it('gives every theme a valid colour, and the themes differ', () => {
    const colours = Object.keys(WATER_THEMES).map((w) => districtTint(w, home.id))
    colours.forEach((c) => {
      expect(c).toBeGreaterThanOrEqual(0)
      expect(c).toBeLessThanOrEqual(0xffffff)
    })
    expect(new Set(colours).size).toBe(colours.length)
  })
  it('treats an unknown water as deep', () => {
    expect(districtTint('mystery', home.id)).toBe(districtTint('deep', home.id))
  })
})

describe('vertexColors', () => {
  it('has a colour for every corner of the 3 x 3 district grid', () => {
    const v = vertexColors('deep')
    expect(v).toHaveLength(4)
    v.forEach((row) => expect(row).toHaveLength(4))
  })
})
