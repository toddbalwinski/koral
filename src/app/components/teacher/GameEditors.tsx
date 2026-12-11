import type { ReactNode } from 'react'
import { DuplicateGameForm } from '@/app/components/teacher/DuplicateGameForm'
import { EditGameForm } from '@/app/components/teacher/EditGameForm'
import { EditQuestionsForm } from '@/app/components/teacher/EditQuestionsForm'
import { NewGameForm } from '@/app/components/teacher/NewGameForm'
import type { ClassGame } from '@/lib/games'
import type { GradeLevel, QuestionSet } from '@/lib/types'

/** What's open above the game list: the new-game form, or one game's settings, copy or questions. */
export type GameEditing =
  | { kind: 'new' }
  | { kind: 'details'; game: ClassGame }
  | { kind: 'copy'; game: ClassGame }
  | { kind: 'questions'; game: ClassGame; questionSet: QuestionSet }

/**
 * The open form (new game, edit, duplicate, edit questions), with a game's results in their
 * place among them (results come from the URL, not from editing).
 */
export function GameEditors({
  editing,
  classId,
  gradeLevel,
  results,
  onCancel,
  onDone,
}: {
  editing: GameEditing | null
  classId: string
  gradeLevel: GradeLevel
  results: ReactNode
  onCancel: () => void
  /** A form saved: close it and reload. */
  onDone: () => void
}) {
  return (
    <>
      {editing?.kind === 'new' && (
        <NewGameForm
          classId={classId}
          gradeLevel={gradeLevel}
          onCancel={onCancel}
          onCreated={onDone}
        />
      )}
      {editing?.kind === 'details' && (
        <EditGameForm
          key={editing.game.id}
          game={editing.game}
          onCancel={onCancel}
          onSaved={onDone}
        />
      )}
      {editing?.kind === 'copy' && (
        <DuplicateGameForm
          key={editing.game.id}
          game={editing.game}
          onCancel={onCancel}
          onCopied={onDone}
        />
      )}
      {results}
      {editing?.kind === 'questions' && (
        <EditQuestionsForm
          key={editing.game.id}
          contentId={editing.game.content_id}
          questionSet={editing.questionSet}
          labels={editing.game.labels}
          template={editing.game.template}
          onCancel={onCancel}
          onSaved={onDone}
        />
      )}
    </>
  )
}
