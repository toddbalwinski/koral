import { describe, expect, it } from 'vitest'
import { match } from './router'

describe('match', () => {
  it('returns the named parts, decoded', () => {
    expect(match('/play/:gameId', '/play/a%20b')).toEqual({ gameId: 'a b' })
    expect(match('/play/:gameId', '/reef/x')).toBeNull()
  })

  it('matches nothing for a part that cannot be decoded (a cut-off link)', () => {
    expect(match('/play/:gameId', '/play/%E0%A4%A')).toBeNull()
  })
})
