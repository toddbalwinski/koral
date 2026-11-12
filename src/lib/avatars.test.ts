import { describe, expect, it } from 'vitest'
import { validAvatar } from '@/lib/avatars'

const good = { species: 'tang', colour: '#3366cc', pattern: 'stripes', accessory: 'crown' }

describe('validAvatar', () => {
  it('accepts a good avatar, with or without an accessory', () => {
    expect(validAvatar(good)).toBe(true)
    expect(validAvatar({ ...good, accessory: null })).toBe(true)
  })

  it('rejects unknown species or accessory, a named colour, and extra fields', () => {
    expect(validAvatar({ ...good, species: 'shark' })).toBe(false)
    expect(validAvatar({ ...good, accessory: 'laser' })).toBe(false)
    expect(validAvatar({ ...good, colour: 'red' })).toBe(false)
    expect(validAvatar({ ...good, name: 'free text' })).toBe(false)
    expect(validAvatar(null)).toBe(false)
  })
})
