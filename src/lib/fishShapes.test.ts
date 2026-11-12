import { describe, expect, it } from 'vitest'
import { ACCESSORIES, PATTERNS, SPECIES, avatarKey } from '@/lib/avatars'
import type { Avatar } from '@/lib/avatars'
import { FISH_H, FISH_W, fishShapes } from '@/lib/fishShapes'

const base: Avatar = { species: 'tang', colour: '#3b82f6', pattern: 'plain', accessory: null }

describe('avatarKey', () => {
  it('is the same for equal avatars and different for every field', () => {
    expect(avatarKey({ ...base })).toBe(avatarKey(base))
    const keys = new Set([
      avatarKey(base),
      avatarKey({ ...base, species: 'angelfish' }),
      avatarKey({ ...base, colour: '#ef4444' }),
      avatarKey({ ...base, pattern: 'spots' }),
      avatarKey({ ...base, accessory: 'crown' }),
    ])
    expect(keys.size).toBe(5)
  })
})

describe('fishShapes', () => {
  const inside = (x: number, y: number) => x >= 0 && x <= FISH_W && y >= 0 && y <= FISH_H

  it('draws every species, pattern and accessory inside the picture', () => {
    for (const species of SPECIES) {
      for (const pattern of PATTERNS) {
        for (const accessory of [null, ...ACCESSORIES]) {
          const shapes = fishShapes({ species, colour: '#22c55e', pattern, accessory })
          expect(shapes.length).toBeGreaterThan(3)
          for (const s of shapes) {
            if (s.t === 'poly') s.pts.forEach(([x, y]) => expect(inside(x, y)).toBe(true))
            else {
              const rx = s.t === 'ellipse' ? s.w / 2 : s.r
              const ry = s.t === 'ellipse' ? s.h / 2 : s.r
              expect(inside(s.x - rx, s.y - ry) && inside(s.x + rx, s.y + ry)).toBe(true)
            }
          }
        }
      }
    }
  })

  it('uses the avatar colour for the body, and adds shapes for patterns and accessories', () => {
    const plain = fishShapes(base)
    expect(plain.some((s) => s.fill === base.colour)).toBe(true)
    expect(fishShapes({ ...base, pattern: 'stripes' }).length).toBeGreaterThan(plain.length)
    expect(fishShapes({ ...base, pattern: 'spots' }).length).toBeGreaterThan(plain.length)
    expect(fishShapes({ ...base, accessory: 'crown' }).length).toBeGreaterThan(plain.length)
  })
})
