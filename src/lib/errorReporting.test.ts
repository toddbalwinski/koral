import { describe, expect, it, vi } from 'vitest'

const insert = vi.fn(() => Promise.resolve({ error: null }))
vi.mock('@/lib/supabase', () => ({ supabase: { from: () => ({ insert }) } }))

const { reportError } = await import('@/lib/errorReporting')

describe('reportError', () => {
  it('sends each message once, with where it happened', () => {
    reportError(new Error('Network down'), 'Load failed')
    reportError(new Error('Network down'), 'Load failed')
    expect(insert).toHaveBeenCalledTimes(1)
    expect(insert.mock.calls[0]).toEqual([
      expect.objectContaining({ message: 'Load failed: Network down' }),
    ])
  })

  it('stops after 20 reports, and never throws', () => {
    for (let i = 0; i < 50; i++) reportError(`problem ${i}`)
    // 20 in all: the first test already sent one (call counts reset between tests).
    expect(insert).toHaveBeenCalledTimes(19)
    insert.mockImplementation(() => {
      throw new Error('broken client')
    })
    expect(() => reportError(new Error('another'))).not.toThrow()
  })
})
