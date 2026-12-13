import { describe, expect, it, vi } from 'vitest'
import { parseViewAs, VIEW_AS_HEADER, viewAsFetch } from '@/lib/viewAs'

const ana = { id: '22222222-2222-2222-2222-222222222222', role: 'student' as const, name: 'Ana' }

describe('parseViewAs', () => {
  it('reads a saved person and refuses anything else', () => {
    expect(parseViewAs(JSON.stringify(ana))).toEqual(ana)
    for (const bad of [null, '', '{', '{}', JSON.stringify({ ...ana, id: 'x' })])
      expect(parseViewAs(bad)).toBeNull()
    expect(parseViewAs(JSON.stringify({ ...ana, role: 'admin' }))).toBeNull()
  })
})

describe('viewAsFetch', () => {
  it('adds the header to database requests only, keeping the others', async () => {
    const base = vi.fn<typeof fetch>(() => Promise.resolve(new Response()))
    const send = viewAsFetch(ana, base)
    await send('https://x.test/rest/v1/classes', { headers: { apikey: 'k' } })
    await send('https://x.test/auth/v1/user', { headers: { apikey: 'k' } })
    const sent = base.mock.calls.map(([, init]) => new Headers(init?.headers))
    expect(sent[0].get(VIEW_AS_HEADER)).toBe(ana.id)
    expect(sent[0].get('apikey')).toBe('k')
    expect(sent[1].has(VIEW_AS_HEADER)).toBe(false)
  })

  it('is plain fetch when nobody is being viewed', () => {
    const base = vi.fn()
    expect(viewAsFetch(null, base)).toBe(base)
  })
})
