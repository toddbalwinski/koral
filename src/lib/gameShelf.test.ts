import { describe, expect, it } from 'vitest'
import { gamesInView, groupByFolder, sortGames, studentShelf } from '@/lib/gameShelf'

const game = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  title: id,
  created_at: '2026-12-01T00:00:00Z',
  due_at: null as string | null,
  folder_id: null as string | null,
  archived_at: null as string | null,
  closes_at: null as string | null,
  ...over,
})
const ids = (games: { id: string }[]) => games.map((g) => g.id)

describe('sortGames', () => {
  const games = [
    game('Unit 10', { created_at: '2026-12-03T00:00:00Z' }),
    game('Unit 2', { created_at: '2026-12-01T00:00:00Z', due_at: '2026-12-20T00:00:00Z' }),
    game('Warm-up', { created_at: '2026-12-02T00:00:00Z', due_at: '2026-12-10T00:00:00Z' }),
  ]
  it('sorts by age, due date (none last) and name with numbers in order', () => {
    expect(ids(sortGames(games, 'newest'))).toEqual(['Unit 10', 'Warm-up', 'Unit 2'])
    expect(ids(sortGames(games, 'oldest'))).toEqual(['Unit 2', 'Warm-up', 'Unit 10'])
    expect(ids(sortGames(games, 'due'))).toEqual(['Warm-up', 'Unit 2', 'Unit 10'])
    expect(ids(sortGames(games, 'title'))).toEqual(['Unit 2', 'Unit 10', 'Warm-up'])
  })
})

describe('folders', () => {
  const games = [
    game('a', { folder_id: 'f1' }),
    game('b'),
    game('c', { folder_id: 'f1', archived_at: '2026-12-05T00:00:00Z' }),
    game('d', { folder_id: 'gone' }),
  ]
  it('shows one part of the list at a time, archived games only in the archive', () => {
    expect(ids(gamesInView(games, 'all'))).toEqual(['a', 'b', 'd'])
    expect(ids(gamesInView(games, { folder: 'f1' }))).toEqual(['a'])
    expect(ids(gamesInView(games, 'loose'))).toEqual(['b'])
    expect(ids(gamesInView(games, 'archived'))).toEqual(['c'])
  })
  it('groups under folder names, skipping empty ones, with the rest last', () => {
    const groups = groupByFolder(games, [
      { id: 'f0', name: 'Empty' },
      { id: 'f1', name: 'Unit 1' },
    ])
    expect(groups.map((g) => [g.folder?.name ?? null, ids(g.games)])).toEqual([
      ['Unit 1', ['a', 'c']],
      [null, ['b', 'd']],
    ])
  })
})

describe('studentShelf', () => {
  it('keeps unplayed games to do, and moves played or closed ones to finished', () => {
    const now = new Date('2026-12-13T12:00:00Z')
    const old = '2026-12-01T00:00:00Z'
    const shelf = studentShelf(
      [
        game('new'),
        game('played'),
        game('closed', { closes_at: old }),
        game('archived-played', { archived_at: old }),
        game('archived-unplayed', { archived_at: old }),
      ],
      (id) => id === 'played' || id === 'archived-played',
      now,
    )
    expect(ids(shelf.todo)).toEqual(['new'])
    expect(ids(shelf.finished)).toEqual(['played', 'closed', 'archived-played'])
  })
})
