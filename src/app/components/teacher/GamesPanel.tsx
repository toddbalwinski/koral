import { useState } from 'react'
import { GameEditors } from '@/app/components/teacher/GameEditors'
import type { GameEditing } from '@/app/components/teacher/GameEditors'
import { GamePreview } from '@/app/components/teacher/GamePreview'
import type { Preview } from '@/app/components/teacher/GamePreview'
import { GameRow } from '@/app/components/teacher/GameRow'
import { ResultsView } from '@/app/components/teacher/ResultsView'
import { useMenuDismiss } from '@/app/hooks/useMenuDismiss'
import { navigate } from '@/app/router'
import { isForStudent } from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { deleteGame } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { toPlayable, tryParseQuestionSet } from '@/lib/questionSet'
import type { GradeLevel } from '@/lib/types'

type GamesPanelProps = {
  classId: string
  gradeLevel: GradeLevel
  games: ClassGame[]
  students: ClassStudent[]
  sessions: FinishedPlay[]
  onChanged: () => void
  /** From the URL: the game whose results are open. */
  resultsGameId: string | null
}

export function GamesPanel({
  classId,
  gradeLevel,
  games,
  students,
  sessions,
  onChanged,
  resultsGameId,
}: GamesPanelProps) {
  const resultsGame = games.find((g) => g.id === resultsGameId)
  const resultsQuestions = resultsGame ? tryParseQuestionSet(resultsGame.questionSet) : null
  const [editing, setEditing] = useState<GameEditing | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [error, setError] = useState<string | null>(null)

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

      {games.length === 0 && !editing ? (
        <div className="empty-state">
          <p>No games yet. Make one and it appears on every student's home in this class.</p>
        </div>
      ) : (
        <ul className="game-list">
          {games.map((game) => (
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
              onDelete={() => void handleDelete(game)}
            />
          ))}
        </ul>
      )}

      {preview && <GamePreview preview={preview} onClose={() => setPreview(null)} />}
    </div>
  )
}
