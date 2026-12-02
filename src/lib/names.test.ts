import { describe, expect, it } from 'vitest'
import { classmateName, cleanName } from '@/lib/names'

describe('classmateName()', () => {
  it('shows a first name and an initial, like the server', () => {
    expect(classmateName('Yara   Long')).toBe('Yara L.')
    expect(classmateName('Ben')).toBe('Ben')
    expect(classmateName(' ')).toBe('A classmate')
    expect(classmateName(null)).toBe('A classmate')
  })

  it('hides a flagged name', () => {
    expect(classmateName('Zed Rock', true)).toBe('A classmate')
  })
})

describe('cleanName()', () => {
  it('tidies spaces and keeps names to 1-40 letters', () => {
    expect(cleanName('  Zed   R  ')).toBe('Zed R')
    expect(cleanName('   ')).toBeNull()
    expect(cleanName('x'.repeat(41))).toBeNull()
  })
})
