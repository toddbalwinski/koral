import { useState } from 'react'
import type { FormEvent } from 'react'
import { GameSettingsFields } from '@/app/components/teacher/GameSettingsFields'
import { QuestionSetEditor } from '@/app/components/teacher/QuestionSetEditor'
import { useAsync } from '@/app/hooks/useAsync'
import { useQuestionSetDraft } from '@/app/hooks/useQuestionSetDraft'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import { dueAtFromDateInput } from '@/lib/dates'
import { DEFAULT_GAME_SETTINGS } from '@/lib/gameSettings'
import { errorMessage } from '@/lib/errors'
import { createClassGame } from '@/lib/games'
import { draftFrom, emptyDraft, hasContent } from '@/lib/questionSetDraft'
import { createQuestionSet, listQuestionSets } from '@/lib/questionSets'
import { SAMPLE_QUESTION_SETS } from '@/lib/sampleQuestionSets'
import type { GameTemplateId, GradeLevel } from '@/lib/types'

type NewGameFormProps = {
  classId: string
  gradeLevel: GradeLevel
  onCreated: () => void
  onCancel: () => void
}

// Select values: a saved set ("saved:<id>"), or "new" for the editor. Picking a
// sample ("sample:<i>") copies it into the editor and switches to "new".
const NEW = 'new'

export function NewGameForm({ classId, gradeLevel, onCreated, onCancel }: NewGameFormProps) {
  const sets = useAsync(listQuestionSets, [])
  const savedSets = (sets.data ?? []).filter((s) => s.questionSet)
  const [picked, setPicked] = useState<string | null>(null)
  // Until the teacher picks, default to their newest saved set, or a blank editor.
  const source = picked ?? (savedSets[0] ? `saved:${savedSets[0].id}` : NEW)
  const saved = savedSets.find((s) => `saved:${s.id}` === source)

  const editor = useQuestionSetDraft(() => emptyDraft(gradeLevel))
  const [template, setTemplate] = useState<GameTemplateId>(GAME_TEMPLATE_LIST[0].id)
  const [revealAnswers, setRevealAnswers] = useState(true)
  const [settings, setSettings] = useState(DEFAULT_GAME_SETTINGS)
  const [dueDate, setDueDate] = useState('')
  // The game name follows the question set title until the teacher types their own.
  const [customTitle, setCustomTitle] = useState<string | null>(null)
  const setTitle = saved ? saved.title : editor.draft.title
  const title = customTitle ?? setTitle
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
      return
    }
    setPicked(value)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    let contentId = saved?.id
    const validated = contentId ? null : editor.validate()
    if (!contentId && !validated) return

    setPending(true)
    try {
      if (validated) {
        contentId = await createQuestionSet(validated)
        // If creating the game fails below, a retry reuses this saved set.
        setPicked(`saved:${contentId}`)
        sets.reload()
      }
      await createClassGame({
        classId,
        contentId: contentId!,
        title: title.trim() || setTitle.trim(),
        template,
        revealAnswers,
        settings,
        dueAt: dueAtFromDateInput(dueDate),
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
          {savedSets.length > 0 && (
            <optgroup label="Your question sets">
              {savedSets.map((s) => (
                <option key={s.id} value={`saved:${s.id}`}>
                  {s.title} (grade {s.questionSet!.gradeLevel}, {s.questionSet!.questions.length}{' '}
                  questions)
                </option>
              ))}
            </optgroup>
          )}
          <option value={NEW}>✏️ Write new questions</option>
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
          <QuestionSetEditor
            draft={editor.draft}
            onChange={editor.setDraft}
            errors={editor.errors}
            focusErrorsSignal={editor.focusErrorsSignal}
          />
        )
      )}

      <label className="field">
        <span>Game type</span>
        <select value={template} onChange={(e) => setTemplate(e.target.value as GameTemplateId)}>
          {GAME_TEMPLATE_LIST.map((t) => (
            <option key={t.id} value={t.id}>
              {t.icon} {t.name}: {t.description}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Game name</span>
        <input
          value={title}
          onChange={(e) => setCustomTitle(e.target.value)}
          placeholder="Same as the question set title"
          maxLength={120}
        />
      </label>
      <label className="field">
        <span>Due date (optional)</span>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="field-date"
        />
        <small>Students see "Due" on the game. They can still play after it.</small>
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={revealAnswers}
          onChange={(e) => setRevealAnswers(e.target.checked)}
        />
        <span>Show the right answer after a wrong one</span>
      </label>
      <GameSettingsFields template={template} settings={settings} onChange={setSettings} />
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
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
