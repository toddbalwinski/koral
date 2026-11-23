import { describe, expect, it } from 'vitest'
import { isNetworkError, retrying } from '@/lib/retry'

const noSleep = () => Promise.resolve()

describe('retrying', () => {
  it('retries network failures until the call succeeds, reporting the wait', async () => {
    let calls = 0
    const waits: boolean[] = []
    const result = await retrying(
      async () => {
        calls++
        if (calls < 3) throw { message: 'TypeError: Failed to fetch', code: '' }
        return 'graded'
      },
      { sleep: noSleep, onWaiting: (w) => waits.push(w) },
    )
    expect(result).toBe('graded')
    expect(calls).toBe(3)
    expect(waits).toEqual([true, false])
  })

  it('throws other errors at once', async () => {
    let calls = 0
    await expect(
      retrying(
        async () => {
          calls++
          throw { message: 'Question not in this game', code: 'P0001' }
        },
        { sleep: noSleep },
      ),
    ).rejects.toMatchObject({ code: 'P0001' })
    expect(calls).toBe(1)
  })

  it('gives up after the last delay', async () => {
    let calls = 0
    await expect(
      retrying(
        async () => {
          calls++
          throw new Error('Timed out')
        },
        { delays: [1, 1], sleep: noSleep },
      ),
    ).rejects.toThrow('Timed out')
    expect(calls).toBe(3)
  })
})

describe('isNetworkError', () => {
  it('recognises browser fetch failures and timeouts', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkError({ message: 'NetworkError when attempting to fetch resource.' })).toBe(
      true,
    )
    expect(isNetworkError(new Error('Load failed'))).toBe(true)
    expect(isNetworkError(new Error('Timed out'))).toBe(true)
    expect(isNetworkError({ message: 'permission denied', code: '42501' })).toBe(false)
  })
})
