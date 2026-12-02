import { describe, expect, it } from 'vitest'
import { parseDisplay } from '@/lib/display'

describe('parseDisplay()', () => {
  it('defaults to the standard font and normal colours', () => {
    expect(parseDisplay(null)).toEqual({ font: 'standard', highContrast: false })
    expect(parseDisplay('not json')).toEqual({ font: 'standard', highContrast: false })
  })

  it('reads the saved font and contrast', () => {
    expect(parseDisplay('{"font":"dyslexic","highContrast":true}')).toEqual({
      font: 'dyslexic',
      highContrast: true,
    })
    expect(parseDisplay('{"font":"comic"}').font).toBe('standard')
  })

  it('keeps the old on/off easy font choice', () => {
    expect(parseDisplay('{"easyFont":true}').font).toBe('easy')
  })
})
