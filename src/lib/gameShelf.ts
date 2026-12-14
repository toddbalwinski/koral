// How a class's games are sorted and shelved: the teacher's list (folders, archive) and the
// student's (to do, finished). Pure functions; the screens load the data.
import { byDueDate } from '@/lib/dates'

type Game = {
  id: string
  title: string
  created_at: string
  due_at: string | null
  folder_id?: string | null
  archived_at?: string | null
  pinned?: boolean
  done_at?: string | null
}
type Folder = { id: string; name: string }

export type GameSort = 'newest' | 'oldest' | 'due' | 'title'

/** The labels a teacher can put on a game; students see them on the card. */
export const GAME_LABELS = [
  { id: 'quiz', name: 'Quiz' },
  { id: 'test', name: 'Test' },
  { id: 'review', name: 'Review' },
  { id: 'homework', name: 'Homework' },
  { id: 'practice', name: 'Practice' },
] as const

export function labelName(label: string | null | undefined): string | null {
  return GAME_LABELS.find((l) => l.id === label)?.name ?? null
}

export const GAME_SORTS: readonly { id: GameSort; label: string }[] = [
  { id: 'newest', label: 'Newest first' },
  { id: 'oldest', label: 'Oldest first' },
  { id: 'due', label: 'Due date' },
  { id: 'title', label: 'Name, A to Z' },
]

/** Pinned games first, then in the order picked. */
export function sortGames<T extends Game>(games: readonly T[], sort: GameSort): T[] {
  const time = (g: T) => new Date(g.created_at).getTime()
  const order: Record<GameSort, (a: T, b: T) => number> = {
    newest: (a, b) => time(b) - time(a),
    oldest: (a, b) => time(a) - time(b),
    due: (a, b) => byDueDate(a, b) || time(b) - time(a),
    // "Unit 2" before "Unit 10".
    title: (a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }),
  }
  return [...games].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || order[sort](a, b))
}

/** Which part of the teacher's list is open: every game, one folder, games in no folder, or the archive. */
export type ShelfView = 'all' | 'loose' | 'archived' | { folder: string }

export function gamesInView<T extends Game>(games: readonly T[], view: ShelfView): T[] {
  if (view === 'archived') return games.filter((g) => g.archived_at)
  const active = games.filter((g) => !g.archived_at)
  if (view === 'all') return active
  if (view === 'loose') return active.filter((g) => !g.folder_id)
  return active.filter((g) => g.folder_id === view.folder)
}

/** Games under their folder's name, folders in the order given, games in no folder last. */
export function groupByFolder<T extends Game>(
  games: readonly T[],
  folders: readonly Folder[],
): { folder: Folder | null; games: T[] }[] {
  const known = new Set(folders.map((f) => f.id))
  return [
    ...folders.map((folder) => ({
      folder,
      games: games.filter((g) => g.folder_id === folder.id),
    })),
    { folder: null, games: games.filter((g) => !g.folder_id || !known.has(g.folder_id)) },
  ].filter((group) => group.games.length > 0)
}

/**
 * A student's games: to do (not played yet, and still playable or opening later) and finished
 * (played, marked done by the teacher, or closed before they played). An archived game they never
 * played is in neither.
 */
export function studentShelf<T extends Game & { closes_at?: string | null }>(
  games: readonly T[],
  played: (gameId: string) => boolean,
  now = new Date(),
): { todo: T[]; finished: T[] } {
  const todo: T[] = []
  const finished: T[] = []
  for (const game of games) {
    if (played(game.id)) finished.push(game)
    else if (game.archived_at) continue
    else if (game.done_at) finished.push(game)
    else if (game.closes_at && new Date(game.closes_at) <= now) finished.push(game)
    else todo.push(game)
  }
  return { todo, finished }
}

/** A student's own marks on a game (the teacher's pin is `pinned` on the game). */
export type MyMarks = { pinned: boolean; folder: string | null; archived: boolean }

type Mark = {
  game_id: string
  pinned: boolean
  archived_at: string | null
  folder_id: string | null
}

/**
 * A student's games with their own marks: pinned when they or the teacher pinned it, and
 * `mine` (their own pin, their folder, and whether they archived it).
 */
export function withMarks<T extends Game>(
  games: readonly T[],
  marks: readonly Mark[],
): (T & { pinned: boolean; mine: MyMarks })[] {
  const byGame = new Map(marks.map((m) => [m.game_id, m]))
  return games.map((game) => {
    const mark = byGame.get(game.id)
    return {
      ...game,
      pinned: !!game.pinned || !!mark?.pinned,
      mine: {
        pinned: !!mark?.pinned,
        folder: mark?.folder_id ?? null,
        archived: !!mark?.archived_at,
      },
    }
  })
}

/** Which part of a student's list is open: to do, finished, one of their folders, or their archive. */
export type StudentView = 'todo' | 'finished' | 'archived' | { folder: string }

/** The games in a student's view. To do and Finished leave out what they archived. */
export function studentGamesInView<T extends Game & { mine: MyMarks }>(
  shelf: { todo: readonly T[]; finished: readonly T[] },
  view: StudentView,
): T[] {
  const all = [...shelf.todo, ...shelf.finished]
  if (view === 'archived') return all.filter((g) => g.mine.archived)
  const kept = (list: readonly T[]) => list.filter((g) => !g.mine.archived)
  if (view === 'todo') return kept(shelf.todo)
  if (view === 'finished') return kept(shelf.finished)
  return kept(all).filter((g) => g.mine.folder === view.folder)
}
