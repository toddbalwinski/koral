import { useState } from 'react'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { DuplicateGameForm } from '@/app/components/teacher/DuplicateGameForm'
import { EditGameForm } from '@/app/components/teacher/EditGameForm'
import { EditQuestionsForm } from '@/app/components/teacher/EditQuestionsForm'
import { NewGameForm } from '@/app/components/teacher/NewGameForm'
import { ResultsView } from '@/app/components/teacher/ResultsView'
import type { ClassStudent } from '@/lib/classes'
import { GAME_TEMPLATES } from '@/games/templates'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { deleteGame } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { previewRound } from '@/lib/play'
import { parseQuestionSet, toPlayable } from '@/lib/questionSet'
import type { GradeLevel, PlayableQuestionSet, QuestionSet } from '@/lib/types'

type GamesPanelProps = {
  classId: string
  gradeLevel: GradeLevel
  games: ClassGame[]
  students: ClassStudent[]
  sessions: FinishedPlay[]
  onChanged: () => void
}

/** What's open above the game list: the new-game form, or one game's settings, questions, or results. */
type Editing =
  | { kind: 'new' }
  | { kind: 'details'; game: ClassGame }
  | { kind: 'copy'; game: ClassGame }
  | { kind: 'questions'; game: ClassGame; questionSet: QuestionSet }
  | { kind: 'results'; game: ClassGame; questionSet: QuestionSet }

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

export function GamesPanel({
  classId,
  gradeLevel,
  games,
  students,
  sessions,
  onChanged,
}: GamesPanelProps) {
  const [editing, setEditing] = useState<Editing | null>(null)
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

  function closeAndRefresh() {
    setEditing(null)
    onChanged()
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <p className="muted">Games your students can play in this class.</p>
        {!editing && (
          <button
            type="button"
            className="button button--primary"
            onClick={() => setEditing({ kind: 'new' })}
          >
            + New game
          </button>
        )}
      </div>

      {editing?.kind === 'new' && (
        <NewGameForm
          classId={classId}
          gradeLevel={gradeLevel}
          onCancel={() => setEditing(null)}
          onCreated={closeAndRefresh}
        />
      )}
      {editing?.kind === 'details' && (
        <EditGameForm
          key={editing.game.id}
          game={editing.game}
          onCancel={() => setEditing(null)}
          onSaved={closeAndRefresh}
        />
      )}
      {editing?.kind === 'copy' && (
        <DuplicateGameForm
          key={editing.game.id}
          game={editing.game}
          onCancel={() => setEditing(null)}
          onCopied={closeAndRefresh}
        />
      )}
      {editing?.kind === 'results' && (
        <ResultsView
          key={editing.game.id}
          game={editing.game}
          questionSet={editing.questionSet}
          students={students}
          plays={sessions.filter((s) => s.game_instance_id === editing.game.id)}
          onClose={() => setEditing(null)}
        />
      )}
      {editing?.kind === 'questions' && (
        <EditQuestionsForm
          key={editing.game.id}
          contentId={editing.game.content_id}
          questionSet={editing.questionSet}
          onCancel={() => setEditing(null)}
          onSaved={closeAndRefresh}
        />
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {games.length === 0 && !editing ? (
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
                    {game.time_limit_seconds && ` · ⏱ ${game.time_limit_seconds}s`}
                    {game.speed_bonus && ' · ⚡ Speed bonus'}
                    {game.due_at && ` · Due ${formatShortDate(game.due_at)}`}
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
                    className="button button--secondary"
                    disabled={!questionSet}
                    onClick={() =>
                      questionSet && setEditing({ kind: 'results', game, questionSet })
                    }
                  >
                    Results
                  </button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => setEditing({ kind: 'details', game })}
                  >
                    Edit game
                  </button>
                  <button
                    type="button"
                    className="button button--ghost"
                    onClick={() => setEditing({ kind: 'copy', game })}
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    className="button button--ghost"
                    disabled={!questionSet}
                    onClick={() =>
                      questionSet && setEditing({ kind: 'questions', game, questionSet })
                    }
                  >
                    Edit questions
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
          shuffleQuestions={preview.game.shuffle_questions}
          shuffleChoices={preview.game.shuffle_choices}
          speedBonus={preview.game.speed_bonus}
          timeLimitSeconds={preview.game.time_limit_seconds}
          newRound={(onlyIds) =>
            previewRound(
              onlyIds
                ? {
                    ...preview.questionSet,
                    questions: preview.questionSet.questions.filter((q) => onlyIds.includes(q.id)),
                  }
                : preview.questionSet,
              preview.game.reveal_answers,
              {
                speedBonus: preview.game.speed_bonus,
                timeLimitSeconds: preview.game.time_limit_seconds,
              },
            )
          }
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
