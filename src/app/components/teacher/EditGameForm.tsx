import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { FolderField } from '@/app/components/teacher/FolderField'
import { GameSetupFields } from '@/app/components/teacher/GameSetupFields'
import { PlayLimitsFields } from '@/app/components/teacher/PlayLimitsFields'
import { draftFromLimits, limitsFromDraft, limitsProblem } from '@/lib/playLimits'
import { TemplatePicker } from '@/app/components/teacher/TemplatePicker'
import { dateInputFromDueAt, dueAtFromDateInput, earliestDay, pastDayProblem } from '@/lib/dates'
import { goalFromGame, switchTemplate } from '@/lib/gamePresets'
import type { GameSetup } from '@/lib/gamePresets'
import { DEFAULT_GAME_SETTINGS } from '@/lib/gameSettings'
import { errorMessage } from '@/lib/errors'
import { gameSettings, updateGame } from '@/lib/games'
import type { ClassGame } from '@/lib/games'
import type { GameFolder } from '@/lib/folders'
import { templateFits, tryParseQuestionSet } from '@/lib/questionSet'
import type { GameTemplateId } from '@/lib/types'

type EditGameFormProps = {
  game: ClassGame
  folders: readonly GameFolder[]
  onFoldersChanged: () => void
  onSaved: () => void
  onCancel: () => void
}

/** Edits a game's name, type, due date, answer reveal, and settings. */
export function EditGameForm({
  game,
  folders,
  onFoldersChanged,
  onSaved,
  onCancel,
}: EditGameFormProps) {
  const [title, setTitle] = useState(game.title)
  const [folderId, setFolderId] = useState(game.folder_id)
  const savedDue = dateInputFromDueAt(game.due_at)
  const [dueDate, setDueDate] = useState(savedDue)
  const dueProblem = pastDayProblem(dueDate, 'due date', savedDue)
  const dueId = useId()
  const [savedLimits] = useState(() => draftFromLimits(game))
  const [limits, setLimits] = useState(savedLimits)
  const [template, setTemplate] = useState<GameTemplateId>(game.template)
  // Lives are stored off for other templates, so a game switched to Reef Runner
  // starts from the default rules.
  const [setup, setSetup] = useState<GameSetup>(() => {
    const stored = gameSettings(game)
    return {
      settings:
        game.template === 'reef-runner'
          ? stored
          : {
              ...stored,
              lives: DEFAULT_GAME_SETTINGS.lives,
              endless: DEFAULT_GAME_SETTINGS.endless,
            },
      goal: goalFromGame(game),
      endlessStarRounds: game.endless_star_rounds,
      revealAnswers: game.reveal_answers,
    }
  })

  // Typed and pick-all questions only play in the Quiz game.
  const questions = tryParseQuestionSet(game.questionSet)?.questions ?? []
  const fits = (t: GameTemplateId) => templateFits(t, questions)
  const shown = fits(template) ? template : 'quiz'

  function pickTemplate(next: GameTemplateId) {
    setSetup({ ...setup, settings: switchTemplate(setup.settings, template, next) })
    setTemplate(next)
  }
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    // The warning is already under the due date; take the teacher there.
    if (dueProblem) return document.getElementById(dueId)?.focus()
    const problem = limitsProblem(limits, savedLimits)
    if (problem) return setError(problem)
    setPending(true)
    setError(null)
    try {
      // Keep the exact stored time if the teacher didn't change the day.
      const dueAt =
        dueDate === dateInputFromDueAt(game.due_at) ? game.due_at : dueAtFromDateInput(dueDate)
      await updateGame(game.id, {
        title: title.trim(),
        template: shown,
        revealAnswers: setup.revealAnswers,
        settings: setup.settings,
        goal: setup.goal,
        endlessStarRounds: setup.endlessStarRounds,
        dueAt,
        limits: limitsFromDraft(limits),
        folderId,
      })
      onSaved()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>Edit game: {game.title}</h3>
      <div className="field-pair">
        <label className="field">
          <span>Game name</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
          />
        </label>
        <FolderField
          classId={game.class_id}
          folders={folders}
          value={folderId}
          onChange={setFolderId}
          onCreated={onFoldersChanged}
        />
      </div>
      <TemplatePicker value={shown} onChange={pickTemplate} fits={fits} />
      <small className="muted">
        Changing the game type keeps the questions and earlier scores.
      </small>
      <label className="field">
        <span>Due date (optional)</span>
        <div className="button-row">
          <input
            id={dueId}
            type="date"
            value={dueDate}
            min={earliestDay(savedDue)}
            onChange={(e) => setDueDate(e.target.value)}
            className="field-date"
            aria-invalid={dueProblem !== null}
            aria-describedby={dueProblem ? `${dueId}-problem` : undefined}
          />
          {dueDate && (
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setDueDate('')}
            >
              Clear
            </button>
          )}
        </div>
        {dueProblem && (
          <small className="form-error" id={`${dueId}-problem`} role="alert">
            {dueProblem}
          </small>
        )}
      </label>
      <GameSetupFields
        template={shown}
        value={setup}
        onChange={setSetup}
        dueAt={
          dueDate === dateInputFromDueAt(game.due_at) ? game.due_at : dueAtFromDateInput(dueDate)
        }
        moreOptions={<PlayLimitsFields value={limits} saved={savedLimits} onChange={setLimits} />}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button
          type="submit"
          className="button button--primary"
          disabled={pending || !title.trim()}
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
