import { useState } from 'react'
import { GameEditors } from '@/app/components/teacher/GameEditors'
import type { GameEditing } from '@/app/components/teacher/GameEditors'
import { GamePreview } from '@/app/components/teacher/GamePreview'
import type { Preview } from '@/app/components/teacher/GamePreview'
import { GameRow } from '@/app/components/teacher/GameRow'
import { GameShelfBar } from '@/app/components/GameShelfBar'
import type { ShelfChip } from '@/app/components/GameShelfBar'
import { ResultsView } from '@/app/components/teacher/ResultsView'
import { useGameSort } from '@/app/hooks/useGameSort'
import { useMenuDismiss } from '@/app/hooks/useMenuDismiss'
import { navigate } from '@/app/router'
import { isForStudent } from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import type { GameFolder } from '@/lib/folders'
import { archiveGame, deleteGame, markGame } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { gamesInView, groupByFolder, sortGames } from '@/lib/gameShelf'
import type { ShelfView } from '@/lib/gameShelf'
import { toPlayable, tryParseQuestionSet } from '@/lib/questionSet'
import type { GradeLevel } from '@/lib/types'

type GamesPanelProps = {
  classId: string
  gradeLevel: GradeLevel
  games: ClassGame[]
  folders: readonly GameFolder[]
  students: ClassStudent[]
  sessions: FinishedPlay[]
  onChanged: () => void
  onFoldersChanged: () => void
  /** From the URL: the game whose results are open. */
  resultsGameId: string | null
}

export function GamesPanel({
  classId,
  gradeLevel,
  games,
  folders,
  students,
  sessions,
  onChanged,
  onFoldersChanged,
  resultsGameId,
}: GamesPanelProps) {
  const resultsGame = games.find((g) => g.id === resultsGameId)
  const resultsQuestions = resultsGame ? tryParseQuestionSet(resultsGame.questionSet) : null
  const [editing, setEditing] = useState<GameEditing | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<ShelfView>('all')
  const [sort, setSort] = useGameSort('teacher', 'newest')

  const shown = sortGames(gamesInView(games, view), sort)
  // Every game: under its folder's name, once there are folders. Otherwise one plain list.
  const groups = view === 'all' ? groupByFolder(shown, folders) : [{ folder: null, games: shown }]
  const headed = view === 'all' && groups.some((g) => g.folder)

  const chips: ShelfChip[] = (
    [
      ['all', 'All games'],
      ...folders.map((f) => [{ folder: f.id }, f.name] as const),
      ...(folders.length > 0 ? [['loose', 'No folder'] as const] : []),
      ['archived', 'Archived'],
    ] as [ShelfView, string][]
  ).map(([chip, label]) => ({
    key: typeof chip === 'object' ? chip.folder : chip,
    label,
    count: gamesInView(games, chip).length,
    pressed: JSON.stringify(chip) === JSON.stringify(view),
    pick: () => setView(chip),
  }))

  useMenuDismiss()

  async function handleDelete(game: ClassGame) {
    if (!window.confirm(`Delete "${game.title}"? Its scores will be deleted too.`)) return
    try {
      await deleteGame(game.id)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  async function change(update: Promise<void>) {
    try {
      await update
      setError(null)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function closeAndRefresh() {
    setEditing(null)
    onChanged()
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="section-title">Games in this class</h2>
        {!editing && (
          <button
            type="button"
            className="button button--primary"
            data-tour="new-game"
            onClick={() => setEditing({ kind: 'new' })}
          >
            + New game
          </button>
        )}
      </div>

      <GameEditors
        editing={editing}
        classId={classId}
        gradeLevel={gradeLevel}
        folders={folders}
        startFolder={typeof view === 'object' ? view.folder : null}
        onFoldersChanged={onFoldersChanged}
        results={
          resultsGame &&
          resultsQuestions && (
            <ResultsView
              key={resultsGame.id}
              game={resultsGame}
              questionSet={resultsQuestions}
              students={students.filter((s) => isForStudent(resultsGame, s.studentId))}
              plays={sessions.filter((s) => s.game_instance_id === resultsGame.id)}
              onClose={() => navigate(`/classes/${classId}`)}
              onReviewMade={onChanged}
            />
          )
        }
        onCancel={() => setEditing(null)}
        onDone={closeAndRefresh}
      />

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {games.length === 0 ? (
        !editing && (
          <div className="empty-state">
            <p>No games yet. Make one and it appears on every student's home in this class.</p>
          </div>
        )
      ) : (
        <>
          <GameShelfBar
            classId={classId}
            chips={chips}
            openFolder={
              typeof view === 'object' ? folders.find((f) => f.id === view.folder) : undefined
            }
            sort={sort}
            onSort={setSort}
            onFoldersChanged={onFoldersChanged}
            onFolderMade={(folder) => setView({ folder })}
            onFolderDeleted={() => {
              setView('all')
              onChanged()
            }}
          />
          {shown.length === 0 && (
            <p className="empty-state">
              {view === 'archived'
                ? 'Nothing archived. Archive a finished game from its More menu: students can’t start it any more, and its results stay here.'
                : 'No games here. Move one in from its More menu, under Name, folder and label.'}
            </p>
          )}
          {groups.map((group) => (
            <section
              key={group.folder?.id ?? 'loose'}
              className="game-group"
              aria-label={headed ? (group.folder?.name ?? 'No folder') : undefined}
            >
              {headed && (
                <h3 className="game-group-title">
                  {group.folder?.name ?? 'No folder'}{' '}
                  <span className="muted num">{group.games.length}</span>
                </h3>
              )}
              <ul className="game-list">
                {group.games.map((game) => (
                  <GameRow
                    key={game.id}
                    classId={classId}
                    game={game}
                    students={students}
                    sessions={sessions}
                    onPreview={(questionSet) =>
                      setPreview({ game, questionSet, playable: toPlayable(questionSet) })
                    }
                    onEdit={setEditing}
                    onArchive={() => void change(archiveGame(game.id, !game.archived_at))}
                    onMark={(marks) => void change(markGame(game.id, marks))}
                    onDelete={() => void handleDelete(game)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {preview && <GamePreview preview={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}
