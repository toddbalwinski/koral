import { useState } from 'react'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { NewGameForm } from '@/app/components/teacher/NewGameForm'
import { GAME_TEMPLATES } from '@/games/templates'
import { errorMessage } from '@/lib/errors'
import { deleteGame } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { previewRound } from '@/lib/play'
import { parseQuestionSet, toPlayable } from '@/lib/questionSet'
import type { PlayableQuestionSet, QuestionSet } from '@/lib/types'

type GamesPanelProps = {
  classId: string
  games: ClassGame[]
  sessions: FinishedPlay[]
  onChanged: () => void
}

function tryParse(game: ClassGame): QuestionSet | null {
  try {
    return parseQuestionSet(game.questionSet)
  } catch {
    return null
  }
}

function averagePercent(sessions: FinishedPlay[]): number | null {
  if (sessions.length === 0) return null
  const sum = sessions.reduce((acc, s) => acc + s.score / s.total, 0)
  return Math.round((sum / sessions.length) * 100)
}

export function GamesPanel({ classId, games, sessions, onChanged }: GamesPanelProps) {
  const [creating, setCreating] = useState(false)
  const [preview, setPreview] = useState<{
    game: ClassGame
    questionSet: QuestionSet
    // Kept in state: a new object each render would restart the game.
    playable: PlayableQuestionSet
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete(game: ClassGame) {
    if (!window.confirm(`Delete "${game.title}"? Its scores will be deleted too.`)) return
    try {
      await deleteGame(game.id)
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <p className="muted">Games your students can play in this class.</p>
        {!creating && (
          <button
            type="button"
            className="button button--primary"
            onClick={() => setCreating(true)}
          >
            + New game
          </button>
        )}
      </div>

      {creating && (
        <NewGameForm
          classId={classId}
          onCancel={() => setCreating(false)}
          onCreated={() => {
            setCreating(false)
            onChanged()
          }}
        />
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {games.length === 0 && !creating ? (
        <div className="empty-state">
          <p className="empty-state-icon" aria-hidden="true">
            🐠
          </p>
          <p>No games yet. Create one to get your class playing!</p>
        </div>
      ) : (
        <ul className="game-grid">
          {games.map((game) => {
            const template = GAME_TEMPLATES[game.template]
            const questionSet = tryParse(game)
            const plays = sessions.filter((s) => s.game_instance_id === game.id)
            const average = averagePercent(plays)
            return (
              <li key={game.id} className="card game-card">
                <span className="game-card-icon" aria-hidden="true">
                  {template.icon}
                </span>
                <div className="game-card-body">
                  <h3>{game.title}</h3>
                  <p className="muted">
                    {template.name} ·{' '}
                    {questionSet
                      ? `${questionSet.questions.length} questions`
                      : 'Invalid questions'}
                  </p>
                  <p className="game-card-stats">
                    {plays.length} {plays.length === 1 ? 'play' : 'plays'}
                    {average !== null && ` · ${average}% average`}
                  </p>
                </div>
                <div className="button-row">
                  <button
                    type="button"
                    className="button button--secondary"
                    disabled={!questionSet}
                    onClick={() =>
                      questionSet &&
                      setPreview({ game, questionSet, playable: toPlayable(questionSet) })
                    }
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    className="button button--danger"
                    onClick={() => void handleDelete(game)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {preview && (
        <LazyGamePlayer
          title={preview.game.title}
          template={preview.game.template}
          questionSet={preview.playable}
          newRound={() => previewRound(preview.questionSet, preview.game.reveal_answers)}
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
