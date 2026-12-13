import type { ReactNode } from 'react'
import { DuplicateGameForm } from '@/app/components/teacher/DuplicateGameForm'
import { EditGameForm } from '@/app/components/teacher/EditGameForm'
import { EditQuestionsForm } from '@/app/components/teacher/EditQuestionsForm'
import { NewGameForm } from '@/app/components/teacher/NewGameForm'
import { OrganizeGameForm } from '@/app/components/teacher/OrganizeGameForm'
import type { GameFolder } from '@/lib/folders'
import type { ClassGame } from '@/lib/games'
import type { GradeLevel, QuestionSet } from '@/lib/types'

/** What's open above the game list: the new-game form, or one game's settings, copy or questions. */
export type GameEditing =
  | { kind: 'new' }
  | { kind: 'details'; game: ClassGame }
  | { kind: 'organize'; game: ClassGame }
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
  folders,
  startFolder,
  onFoldersChanged,
  results,
  onCancel,
  onDone,
}: {
  editing: GameEditing | null
  classId: string
  gradeLevel: GradeLevel
  folders: readonly GameFolder[]
  /** The folder open in the list, for a new game. */
  startFolder: string | null
  onFoldersChanged: () => void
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
          folders={folders}
          startFolder={startFolder}
          onFoldersChanged={onFoldersChanged}
          onCancel={onCancel}
          onCreated={onDone}
        />
      )}
      {editing?.kind === 'details' && (
        <EditGameForm
          key={editing.game.id}
          game={editing.game}
          folders={folders}
          onFoldersChanged={onFoldersChanged}
          onCancel={onCancel}
          onSaved={onDone}
        />
      )}
      {editing?.kind === 'organize' && (
        <OrganizeGameForm
          key={editing.game.id}
          game={editing.game}
          folders={folders}
          onFoldersChanged={onFoldersChanged}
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
