import { useEffect, useState } from 'react'
import type { MouseEvent } from 'react'
import { Avatar, GameCover } from '@/app/components/GameCover'
import { LazyGamePlayer } from '@/app/components/LazyGamePlayer'
import { DuplicateGameForm } from '@/app/components/teacher/DuplicateGameForm'
import { EditGameForm } from '@/app/components/teacher/EditGameForm'
import { EditQuestionsForm } from '@/app/components/teacher/EditQuestionsForm'
import { NewGameForm } from '@/app/components/teacher/NewGameForm'
import { ResultsView } from '@/app/components/teacher/ResultsView'
import { navigate } from '@/app/router'
import type { ClassStudent } from '@/lib/classes'
import { isForStudent } from '@/lib/assignments'
import { GAME_TEMPLATES } from '@/games/templates'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { deleteGame } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { previewRound } from '@/lib/play'
import { tryParseQuestionSet, toPlayable } from '@/lib/questionSet'
import { averagePercent } from '@/lib/results'
import type { GradeLevel, PlayableQuestionSet, QuestionSet } from '@/lib/types'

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

/** What's open above the game list: the new-game form, or one game's settings, questions, or results. */
type Editing =
  | { kind: 'new' }
  | { kind: 'details'; game: ClassGame }
  | { kind: 'copy'; game: ClassGame }
  | { kind: 'questions'; game: ClassGame; questionSet: QuestionSet }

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
  const [editing, setEditing] = useState<Editing | null>(null)
  const [preview, setPreview] = useState<{
    game: ClassGame
    questionSet: QuestionSet
    // Kept in state: a new object each render would restart the game.
    playable: PlayableQuestionSet
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  // The row menus are native <details>: close an open one on an outside click or Escape.
  useEffect(() => {
    function close(event: Event) {
      const inside = event.target instanceof Node ? event.target : null
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      document.querySelectorAll('details.menu[open]').forEach((menu) => {
        if (event instanceof KeyboardEvent || !menu.contains(inside)) menu.removeAttribute('open')
      })
    }
    document.addEventListener('click', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', close)
    }
  }, [])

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
      {resultsGame && resultsQuestions && (
        <ResultsView
          key={resultsGame.id}
          game={resultsGame}
          questionSet={resultsQuestions}
          students={students.filter((s) => isForStudent(resultsGame, s.studentId))}
          plays={sessions.filter((s) => s.game_instance_id === resultsGame.id)}
          onClose={() => navigate(`/classes/${classId}`)}
          onReviewMade={onChanged}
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
          <p>No games yet. Make one and it appears on every student's home in this class.</p>
        </div>
      ) : (
        <ul className="game-list">
          {games.map((game) => {
            const template = GAME_TEMPLATES[game.template]
            const questionSet = tryParseQuestionSet(game.questionSet)
            const plays = sessions.filter((s) => s.game_instance_id === game.id)
            const average = averagePercent(plays)
            const played = new Set(plays.map((p) => p.student_id))
            // A game for a group only lists the students it's for.
            const forWhom = students.filter((s) => isForStudent(game, s.studentId))
            const closeMenu = (e: MouseEvent<HTMLElement>) =>
              e.currentTarget.closest('details')?.removeAttribute('open')
            return (
              <li key={game.id} className="game-row">
                <GameCover template={game.template} className="game-row-cover" />
                <div className="game-row-main">
                  <h3>{game.title}</h3>
                  <p className="muted">
                    {template.name} ·{' '}
                    {questionSet
                      ? `${questionSet.questions.length} questions`
                      : 'Invalid questions'}
                    {game.time_limit_seconds && ` · ${game.time_limit_seconds} s timer`}
                    {game.speed_bonus && ' · Speed bonus'}
                    {game.student_ids && (
                      <>
                        {' · '}
                        <span className="pill pill--neutral">
                          For {game.student_ids.length}{' '}
                          {game.student_ids.length === 1 ? 'student' : 'students'}
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <p
                  className="game-row-due"
                  data-played={` · ${played.size} of ${forWhom.length} played`}
                >
                  {game.due_at ? (
                    `Due ${formatShortDate(game.due_at)}`
                  ) : (
                    <span className="muted">No due date</span>
                  )}
                </p>
                <div className="game-row-roster">
                  {forWhom.length > 0 && (
                    <span className="roster" aria-hidden="true">
                      {forWhom.map((s) => (
                        <span
                          key={s.studentId}
                          className={played.has(s.studentId) ? 'roster-on' : 'roster-off'}
                          title={s.displayName}
                        >
                          <Avatar id={s.studentId} name={s.displayName} />
                        </span>
                      ))}
                    </span>
                  )}
                  <span className="num">
                    {played.size} of {forWhom.length} played
                  </span>
                </div>
                <p className="game-row-average num">
                  {average === null ? <span className="dash">—</span> : `${average}%`}
                  <small>average</small>
                </p>
                <div className="game-row-actions">
                  <button
                    type="button"
                    className="button button--secondary button--small"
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
                    className="button button--secondary button--small"
                    disabled={!questionSet}
                    onClick={() => navigate(`/classes/${classId}/games/${game.id}/results`)}
                  >
                    Results
                  </button>
                  <details className="menu">
                    <summary className="button button--ghost button--small">
                      More<span className="visually-hidden"> for {game.title}</span>
                    </summary>
                    <div className="menu-list">
                      <button
                        type="button"
                        onClick={(e) => {
                          closeMenu(e)
                          setEditing({ kind: 'details', game })
                        }}
                      >
                        Edit game
                      </button>
                      <button
                        type="button"
                        disabled={!questionSet}
                        onClick={(e) => {
                          closeMenu(e)
                          if (questionSet) setEditing({ kind: 'questions', game, questionSet })
                        }}
                      >
                        Edit questions
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          closeMenu(e)
                          setEditing({ kind: 'copy', game })
                        }}
                      >
                        Duplicate
                      </button>
                      <button
                        type="button"
                        className="menu-danger"
                        onClick={(e) => {
                          closeMenu(e)
                          void handleDelete(game)
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </details>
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
          lives={preview.game.lives}
          endless={preview.game.endless}
          newRound={(onlyIds) =>
            previewRound(
              onlyIds
                ? {
                    ...preview.questionSet,
                    questions: preview.questionSet.questions.filter((q) => onlyIds.includes(q.id)),
                  }
                : preview.questionSet,
              preview.game,
              { practice: onlyIds !== undefined },
            )
          }
          onClose={() => setPreview(null)}
        />
      )}
    </div>
  )
}
