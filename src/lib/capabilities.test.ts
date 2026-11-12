// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { webglAvailable } from '@/lib/capabilities'

afterEach(() => vi.restoreAllMocks())

describe('webglAvailable', () => {
  it('is false when the browser gives no WebGL context', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(webglAvailable()).toBe(false)
  })

  it('is true when it does', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never)
    expect(webglAvailable()).toBe(true)
  })

  it('is false when asking for a context throws', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(webglAvailable()).toBe(false)
  })
})
