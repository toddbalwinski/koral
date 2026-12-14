// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { useAsync } from '@/app/hooks/useAsync'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

// A link to a game with no tries left opened it, because the list of plays loaded for "no games
// yet" looked like the real one.
it('is fresh only once the result for the current deps is in', async () => {
  const resolve: Record<string, (value: string) => void> = {}
  const { result, rerender } = renderHook(
    ({ id }) => useAsync(() => new Promise<string>((done) => (resolve[id] = done)), [id]),
    { initialProps: { id: 'a' } },
  )
  expect(result.current.fresh).toBe(false)
  await act(async () => resolve.a('A'))
  expect(result.current).toMatchObject({ data: 'A', fresh: true })
  rerender({ id: 'b' })
  expect(result.current).toMatchObject({ data: 'A', loading: false, fresh: false })
  await act(async () => resolve.b('B'))
  expect(result.current).toMatchObject({ data: 'B', fresh: true })
})
