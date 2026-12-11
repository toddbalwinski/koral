// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { withTimeout } from '@/lib/retry'

afterEach(() => vi.useRealTimers())

describe('withTimeout', () => {
  it('passes a settled promise through and rejects one that takes too long', async () => {
    await expect(withTimeout(Promise.resolve(7), 50)).resolves.toBe(7)
    vi.useFakeTimers()
    const slow = withTimeout(new Promise(() => {}), 15_000)
    vi.advanceTimersByTime(15_000)
    await expect(slow).rejects.toThrow('Timed out')
  })
})
