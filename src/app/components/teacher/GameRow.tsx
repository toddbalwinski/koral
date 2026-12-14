import { Avatar, GameCover } from '@/app/components/GameCover'
import { MenuButton } from '@/app/components/MenuButton'
import type { GameEditing } from '@/app/components/teacher/GameEditors'
import { navigate } from '@/app/router'
import { templateInfo } from '@/games/templates'
import { isForStudent } from '@/lib/assignments'
import type { ClassStudent } from '@/lib/classes'
import { formatShortDate } from '@/lib/dates'
import { labelName } from '@/lib/gameShelf'
import type { ClassGame, FinishedPlay, GameInstance } from '@/lib/games'
import { tryParseQuestionSet } from '@/lib/questionSet'
import { averagePercent } from '@/lib/results'
import type { QuestionSet } from '@/lib/types'

/** One game in the class: what it is, due date, who has played, average, and its actions. */
export function GameRow({
  classId,
  game,
  students,
  sessions,
  onPreview,
  onEdit,
  onArchive,
  onMark,
  onDelete,
}: {
  classId: string
  game: ClassGame
  students: readonly ClassStudent[]
  sessions: readonly FinishedPlay[]
  onPreview: (questionSet: QuestionSet) => void
  onEdit: (editing: GameEditing) => void
  /** Archive it, or restore an archived one. */
  onArchive: () => void
  /** Pin it, or mark it done (students see it under Finished; it still plays). */
  onMark: (marks: Partial<Pick<GameInstance, 'pinned' | 'done_at'>>) => void
  onDelete: () => void
}) {
  const template = templateInfo(game.template)
  const questionSet = tryParseQuestionSet(game.questionSet)
  const plays = sessions.filter((s) => s.game_instance_id === game.id)
  const average = averagePercent(plays)
  const played = new Set(plays.map((p) => p.student_id))
  // A game for a group only lists the students it's for.
  const forWhom = students.filter((s) => isForStudent(game, s.studentId))
  return (
    <li className="game-row">
      <GameCover template={game.template} className="game-row-cover" />
      <div className="game-row-main">
        <h3>
          {game.pinned && (
            <span className="pin" title="Pinned to the top">
              <span aria-hidden="true">📌</span>
              <span className="visually-hidden">Pinned: </span>
            </span>
          )}
          {game.title}
        </h3>
        <p className="muted">
          {template.name} ·{' '}
          {questionSet ? `${questionSet.questions.length} questions` : 'Invalid questions'}
          {game.time_limit_seconds && ` · ${game.time_limit_seconds} s timer`}
          {game.speed_bonus && ' · Speed bonus'}
          {game.label && (
            <>
              {' · '}
              <span className={`pill game-label game-label--${game.label}`}>
                {labelName(game.label)}
              </span>
            </>
          )}
          {game.done_at && (
            <>
              {' · '}
              <span className="pill pill--neutral">Done</span>
            </>
          )}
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
      <p className="game-row-due" data-played={` · ${played.size} of ${forWhom.length} played`}>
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
          onClick={() => questionSet && onPreview(questionSet)}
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
            <MenuButton onPick={() => onEdit({ kind: 'organize', game })}>
              Name, folder and label
            </MenuButton>
            <MenuButton onPick={() => onMark({ pinned: !game.pinned })}>
              {game.pinned ? 'Unpin' : 'Pin to top'}
            </MenuButton>
            <MenuButton
              onPick={() => onMark({ done_at: game.done_at ? null : new Date().toISOString() })}
            >
              {game.done_at ? 'Mark not done' : 'Mark done'}
            </MenuButton>
            <MenuButton onPick={() => onEdit({ kind: 'details', game })}>Edit game</MenuButton>
            <MenuButton
              disabled={!questionSet}
              onPick={() => questionSet && onEdit({ kind: 'questions', game, questionSet })}
            >
              Edit questions
            </MenuButton>
            <MenuButton onPick={() => onEdit({ kind: 'copy', game })}>Duplicate</MenuButton>
            <MenuButton onPick={onArchive}>{game.archived_at ? 'Restore' : 'Archive'}</MenuButton>
            <MenuButton className="menu-danger" onPick={onDelete}>
              Delete
            </MenuButton>
          </div>
        </details>
      </div>
    </li>
  )
}
