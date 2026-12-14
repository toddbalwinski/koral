import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'
import { FolderField } from '@/app/components/teacher/FolderField'
import { GameSetupFields } from '@/app/components/teacher/GameSetupFields'
import { QuestionBuilder } from '@/app/components/teacher/QuestionBuilder'
import { PlayLimitsFields } from '@/app/components/teacher/PlayLimitsFields'
import { NO_LIMITS, limitsFromDraft, limitsProblem } from '@/lib/playLimits'
import { TemplatePicker } from '@/app/components/teacher/TemplatePicker'
import { useAsync } from '@/app/hooks/useAsync'
import { useLeaveWarning } from '@/app/hooks/useLeaveWarning'
import { useQuestionSetDraft } from '@/app/hooks/useQuestionSetDraft'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import { defaultGameSetup, switchTemplate } from '@/lib/gamePresets'
import { dueAtFromDateInput, earliestDay, pastDayProblem } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import type { GameFolder } from '@/lib/folders'
import { createClassGame } from '@/lib/games'
import { draftFrom, emptyDraft, hasContent, questionNeeds } from '@/lib/questionSetDraft'
import { templateFits } from '@/lib/questionSet'
import { subjectLabel, SUBJECTS } from '@/lib/labels'
import { createQuestionSet, listQuestionSets } from '@/lib/questionSets'
import { SAMPLE_QUESTION_SETS } from '@/lib/sampleQuestionSets'
import { registerReviewTarget } from '@/lib/worksheetJob'
import type { GameTemplateId, GradeLevel } from '@/lib/types'

type NewGameFormProps = {
  classId: string
  gradeLevel: GradeLevel
  folders: readonly GameFolder[]
  /** The folder open in the list: new games start in it. */
  startFolder: string | null
  onFoldersChanged: () => void
  onCreated: () => void
  onCancel: () => void
}

// Select values: a saved set ("saved:<id>"), or "new" for the editor. Picking a
// sample ("sample:<i>") copies it into the editor and switches to "new".
const NEW = 'new'

export function NewGameForm({
  classId,
  gradeLevel,
  folders,
  startFolder,
  onFoldersChanged,
  onCreated,
  onCancel,
}: NewGameFormProps) {
  const sets = useAsync(listQuestionSets, [])
  const savedSets = (sets.data ?? []).filter((s) => s.questionSet)
  const [picked, setPicked] = useState<string | null>(null)
  // Until the teacher picks, default to their newest saved set, or a blank editor.
  const source = picked ?? (savedSets[0] ? `saved:${savedSets[0].id}` : NEW)
  const saved = savedSets.find((s) => `saved:${s.id}` === source)

  const editor = useQuestionSetDraft(() => emptyDraft(gradeLevel))
  const [template, setTemplate] = useState<GameTemplateId>(GAME_TEMPLATE_LIST[0].id)
  const [setup, setSetup] = useState(() => defaultGameSetup(GAME_TEMPLATE_LIST[0].id))
  const [folderId, setFolderId] = useState(startFolder)
  const [dueDate, setDueDate] = useState('')
  const dueProblem = pastDayProblem(dueDate, 'due date')
  const dueId = useId()
  const [limits, setLimits] = useState(NO_LIMITS)
  // The game name follows the question set title until the teacher types their own.
  const [customTitle, setCustomTitle] = useState<string | null>(null)
  const setTitle = saved ? saved.title : editor.draft.title
  const title = customTitle ?? setTitle
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [builderOpen, setBuilderOpen] = useState(false)
  // Writing new questions with the builder closed: Review on a finished worksheet draft opens it.
  const canReview = source === NEW && !builderOpen
  useEffect(() => {
    if (canReview) return registerReviewTarget(() => setBuilderOpen(true))
  }, [canReview])

  // Pick-all, order, match and picture questions only play in the Quiz game (templateFits).
  const questions = saved
    ? saved.questionSet!.questions
    : source === NEW
      ? editor.draft.questions.map((q) => ({
          type: q.type === 'choice' ? undefined : q.type,
          image: q.image || undefined,
        }))
      : []
  const fits = (t: GameTemplateId) => templateFits(t, questions)
  const game = fits(template) ? template : 'quiz'
  // Questions typed here and not saved yet: leaving loses them, so ask first.
  const unsaved = source === NEW && hasContent(editor.draft)
  useLeaveWarning(unsaved)
  const questionCount = editor.draft.questions.length
  const notReady = editor.draft.questions.filter((q) => questionNeeds(q) !== null).length

  function pickTemplate(next: GameTemplateId) {
    setSetup({ ...setup, settings: switchTemplate(setup.settings, template, next) })
    setTemplate(next)
  }

  function pickSource(value: string) {
    if (value.startsWith('sample:')) {
      if (
        source === NEW &&
        hasContent(editor.draft) &&
        !window.confirm('Replace the questions you typed with this sample?')
      ) {
        return
      }
      const sample = SAMPLE_QUESTION_SETS[Number(value.slice('sample:'.length))]
      editor.reset(draftFrom(sample, { copy: true }))
      setPicked(NEW)
      setBuilderOpen(true)
      return
    }
    setPicked(value)
    if (value === NEW) setBuilderOpen(true)
  }

  function cancel() {
    if (unsaved && !window.confirm('Leave without saving? The questions you typed will be lost.')) {
      return
    }
    onCancel()
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    // The warning is already under the due date; take the teacher there.
    if (dueProblem) return document.getElementById(dueId)?.focus()
    const problem = limitsProblem(limits)
    if (problem) return setError(problem)
    let contentId = saved?.id
    const validated = contentId ? null : editor.validate()
    if (!contentId && !validated) {
      setBuilderOpen(true)
      return
    }

    setPending(true)
    try {
      if (validated) {
        contentId = await createQuestionSet(validated, editor.draft)
        // If creating the game fails below, a retry reuses this saved set.
        setPicked(`saved:${contentId}`)
        sets.reload()
      }
      await createClassGame({
        classId,
        contentId: contentId!,
        title: title.trim() || setTitle.trim(),
        template: game,
        revealAnswers: setup.revealAnswers,
        settings: setup.settings,
        goal: setup.goal,
        endlessStarRounds: setup.endlessStarRounds,
        dueAt: dueAtFromDateInput(dueDate),
        limits: limitsFromDraft(limits),
        folderId,
      })
      onCreated()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form form--wide" onSubmit={handleSubmit} noValidate>
      <h3>New game</h3>
      <label className="field">
        <span>Questions</span>
        <select value={source} onChange={(e) => pickSource(e.target.value)}>
          {/* Your sets, grouped by subject (sets without one last), with their tags. */}
          {[...SUBJECTS.map((s) => s.id), null].map((subject) => {
            const group = savedSets.filter((s) => s.subject === subject)
            if (group.length === 0) return null
            const label = subject
              ? `Your ${subjectLabel(subject).toLowerCase()} sets`
              : savedSets.length === group.length
                ? 'Your question sets'
                : 'Your other sets'
            return (
              <optgroup key={subject ?? 'none'} label={label}>
                {group.map((s) => (
                  <option key={s.id} value={`saved:${s.id}`}>
                    {s.title} (grade {s.questionSet!.gradeLevel}, {s.questionSet!.questions.length}{' '}
                    questions{s.tags.length > 0 ? `; ${s.tags.join(', ')}` : ''})
                  </option>
                ))}
              </optgroup>
            )
          })}
          <option value={NEW}>Write new questions</option>
          <optgroup label="Start from a sample (copied so you can edit it)">
            {SAMPLE_QUESTION_SETS.map((set, i) => (
              <option key={set.title} value={`sample:${i}`}>
                Sample: {set.title} (grade {set.gradeLevel}, {set.questions.length} questions)
              </option>
            ))}
          </optgroup>
        </select>
        {sets.error ? (
          <small className="form-error">
            Couldn't load your saved question sets: {errorMessage(sets.error)}
          </small>
        ) : null}
      </label>

      {picked === null && sets.loading ? (
        <p className="muted">Loading your question sets…</p>
      ) : (
        source === NEW && (
          <div className="question-summary">
            <p>
              <strong>{editor.draft.title.trim() || 'Untitled question set'}</strong>
              <span className="muted">
                {' · '}
                {questionCount} {questionCount === 1 ? 'question' : 'questions'}
                {notReady > 0 && `, ${notReady} still ${notReady === 1 ? 'needs' : 'need'} work`}
              </span>
            </p>
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setBuilderOpen(true)}
            >
              {hasContent(editor.draft) ? 'Edit questions' : 'Write questions'}
            </button>
          </div>
        )
      )}
      {builderOpen && source === NEW && (
        <QuestionBuilder
          heading="Write questions"
          note="These questions are saved with the game when you create it."
          draft={editor.draft}
          onChange={editor.setDraft}
          errors={editor.errors}
          focusErrorsSignal={editor.focusErrorsSignal}
          primaryLabel="Done"
          onPrimary={() => setBuilderOpen(false)}
          onClose={() => setBuilderOpen(false)}
          template={template}
        />
      )}

      <div className="field-pair">
        <label className="field">
          <span>Game name</span>
          <input
            value={title}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Same as the question set title"
            maxLength={120}
          />
        </label>
        <FolderField
          classId={classId}
          folders={folders}
          value={folderId}
          onChange={setFolderId}
          onCreated={onFoldersChanged}
        />
      </div>
      <TemplatePicker value={game} onChange={pickTemplate} fits={fits} />
      <label className="field">
        <span>Due date (optional)</span>
        <input
          id={dueId}
          type="date"
          value={dueDate}
          min={earliestDay()}
          onChange={(e) => setDueDate(e.target.value)}
          className="field-date"
          aria-invalid={dueProblem !== null}
          aria-describedby={dueProblem ? `${dueId}-problem` : undefined}
        />
        {dueProblem ? (
          <small className="form-error" id={`${dueId}-problem`} role="alert">
            {dueProblem}
          </small>
        ) : (
          <small>
            Students see "Due" on the game. To stop play after it, set a closing day below.
          </small>
        )}
      </label>
      <GameSetupFields
        template={game}
        value={setup}
        onChange={setSetup}
        dueAt={dueAtFromDateInput(dueDate)}
        moreOptions={<PlayLimitsFields value={limits} onChange={setLimits} />}
      />
      {editor.errors.size > 0 && source === NEW && (
        <p className="form-error" role="alert">
          Fix the highlighted {editor.errors.size === 1 ? 'problem' : 'problems'} to create the
          game.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="button-row">
        <button
          type="submit"
          className="button button--primary"
          disabled={pending || (source !== NEW && !saved)}
        >
          {pending ? 'Creating…' : 'Create game'}
        </button>
        <button type="button" className="button button--ghost" onClick={cancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
