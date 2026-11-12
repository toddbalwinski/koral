import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const { groupReview } = await import('@/lib/review')

describe('groupReview', () => {
  it('groups due questions by game, keeping the server order', () => {
    expect(
      groupReview([
        { game_id: 'g2', game_title: 'Fractions', question_id: 'a' },
        { game_id: 'g1', game_title: 'Tables', question_id: 'x' },
        { game_id: 'g2', game_title: 'Fractions', question_id: 'b' },
      ]),
    ).toEqual([
      { gameId: 'g2', title: 'Fractions', questionIds: ['a', 'b'] },
      { gameId: 'g1', title: 'Tables', questionIds: ['x'] },
    ])
  })
})
