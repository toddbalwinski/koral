import { useState } from 'react'
import type { FormEvent } from 'react'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import { errorMessage } from '@/lib/errors'
import { createClassGame } from '@/lib/games'
import { SAMPLE_QUESTION_SETS } from '@/lib/sampleQuestionSets'
import type { GameTemplateId } from '@/lib/types'

type NewGameFormProps = {
  classId: string
  onCreated: () => void
  onCancel: () => void
}

export function NewGameForm({ classId, onCreated, onCancel }: NewGameFormProps) {
  const [sampleIndex, setSampleIndex] = useState(0)
  const [template, setTemplate] = useState<GameTemplateId>(GAME_TEMPLATE_LIST[0].id)
  const [title, setTitle] = useState(SAMPLE_QUESTION_SETS[0].title)
  const [revealAnswers, setRevealAnswers] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const questionSet = SAMPLE_QUESTION_SETS[sampleIndex]

  function pickSample(index: number) {
    // Follow the question set's title unless the teacher already renamed the game.
    if (title === questionSet.title) setTitle(SAMPLE_QUESTION_SETS[index].title)
    setSampleIndex(index)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await createClassGame({ classId, title: title.trim(), template, revealAnswers, questionSet })
      onCreated()
    } catch (err) {
      setError(errorMessage(err))
      setPending(false)
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3>New game</h3>
      <label className="field">
        <span>Questions</span>
        <select value={sampleIndex} onChange={(e) => pickSample(Number(e.target.value))}>
          {SAMPLE_QUESTION_SETS.map((set, i) => (
            <option key={set.title} value={i}>
              Sample: {set.title} (grade {set.gradeLevel}, {set.questions.length} questions)
            </option>
          ))}
        </select>
        <small>Worksheet upload is coming soon. For now, pick a sample question set.</small>
      </label>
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
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={revealAnswers}
          onChange={(e) => setRevealAnswers(e.target.checked)}
        />
        <span>Show the right answer after a wrong one</span>
      </label>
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
          {pending ? 'Creating…' : 'Create game'}
        </button>
        <button type="button" className="button button--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
