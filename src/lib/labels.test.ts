import { describe, expect, it } from 'vitest'
import { allTags, asSubject, matchesLabels, parseTags } from './labels'

describe('parseTags', () => {
  it('splits, trims and drops empty and repeated tags', () => {
    expect(parseTags(' Fractions, unit 3,, fractions ,  ')).toEqual(['Fractions', 'unit 3'])
  })
  it('keeps at most five, each at most 24 characters', () => {
    expect(parseTags('a,b,c,d,e,f')).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(parseTags('x'.repeat(30))[0]).toHaveLength(24)
  })
})

describe('matchesLabels', () => {
  const labels = { subject: 'math' as const, tags: ['Fractions'] }
  it('matches by subject and tag, ignoring tag case', () => {
    expect(matchesLabels(labels, null, null)).toBe(true)
    expect(matchesLabels(labels, 'math', 'fractions')).toBe(true)
    expect(matchesLabels(labels, 'science', null)).toBe(false)
    expect(matchesLabels(labels, null, 'decimals')).toBe(false)
  })
})

describe('allTags and asSubject', () => {
  it('lists each tag once, sorted', () => {
    expect(
      allTags([
        { subject: null, tags: ['b', 'A'] },
        { subject: null, tags: ['a'] },
      ]),
    ).toEqual(['A', 'b'])
  })
  it('accepts only known subjects', () => {
    expect(asSubject('science')).toBe('science')
    expect(asSubject('art')).toBeNull()
  })
})
