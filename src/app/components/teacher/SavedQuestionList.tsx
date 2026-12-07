import { useMemo, useState } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { errorMessage } from '@/lib/errors'
import { allTags, matchesLabels, SUBJECTS } from '@/lib/labels'
import type { Subject } from '@/lib/labels'
import { deleteSavedQuestion, listSavedQuestions, setQuestionShared } from '@/lib/teacherBank'
import type { SavedQuestion } from '@/lib/teacherBank'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel, Question } from '@/lib/types'

type SavedQuestionListProps = {
  /** "mine": the teacher's own saved questions; "shared": what other teachers shared. */
  source: 'mine' | 'shared'
  initialGrade: GradeLevel
  onAdd: (questions: Question[]) => void
}

/** The right answer, in words, for the list. */
function answerText(q: Question): string {
  switch (q.type) {
    case 'text':
      return q.answers.join(' / ')
    case 'number':
      return q.answer
    case 'multi':
      return q.answerIndexes.map((i) => q.choices[i]).join(', ')
    case 'order':
      return q.items.join(' → ')
    case 'match':
      return q.pairs.map((p) => `${p.left} = ${p.right}`).join(', ')
    default:
      return q.choices[q.answerIndex] ?? ''
  }
}

/** A teacher's saved questions (or other teachers' shared ones) to copy into a set. */
export function SavedQuestionList({ source, initialGrade, onAdd }: SavedQuestionListProps) {
  const saved = useAsync(listSavedQuestions, [])
  const [grade, setGrade] = useState<GradeLevel | null>(initialGrade)
  const [subject, setSubject] = useState<Subject | null>(null)
  const [tag, setTag] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const mineOrShared = useMemo(
    () => (saved.data ?? []).filter((q) => (source === 'mine' ? q.mine : !q.mine)),
    [saved.data, source],
  )
  const tags = useMemo(() => allTags(mineOrShared), [mineOrShared])
  const needle = search.trim().toLowerCase()
  const shown = mineOrShared.filter(
    (q) =>
      (grade === null || q.gradeLevel === null || q.gradeLevel === grade) &&
      matchesLabels(q, subject, tag) &&
      (needle === '' || q.question.prompt.toLowerCase().includes(needle)),
  )
  const selected = mineOrShared.filter((q) => picked.has(q.id))

  function toggle(id: string) {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }

  async function change(q: SavedQuestion, action: () => Promise<void>) {
    setBusy(q.id)
    setError(null)
    try {
      await action()
      saved.reload()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  const empty =
    source === 'mine'
      ? 'Nothing saved yet. Use "Save to bank" on any question to keep it here.'
      : 'No other teacher has shared questions yet.'

  return (
    <>
      <div className="bank-filters">
        <label className="field">
          <span>Grade</span>
          <select
            value={grade ?? ''}
            onChange={(e) =>
              setGrade(e.target.value ? (Number(e.target.value) as GradeLevel) : null)
            }
          >
            <option value="">All grades</option>
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Subject</span>
          <select
            value={subject ?? ''}
            onChange={(e) => setSubject((e.target.value || null) as Subject | null)}
          >
            <option value="">All subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Tag</span>
          <select value={tag ?? ''} onChange={(e) => setTag(e.target.value || null)}>
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Search</span>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {saved.loading && <p className="muted">Loading saved questions…</p>}
      {saved.error ? (
        <p className="form-error" role="alert">
          Couldn't load saved questions: {errorMessage(saved.error)}
        </p>
      ) : null}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {saved.data && (
        <ul className="bank-list">
          {mineOrShared.length === 0 && <li className="muted">{empty}</li>}
          {mineOrShared.length > 0 && shown.length === 0 && (
            <li className="muted">No questions match these filters.</li>
          )}
          {shown.map((q) => (
            <li key={q.id} className="saved-item">
              <label className="bank-item">
                <input type="checkbox" checked={picked.has(q.id)} onChange={() => toggle(q.id)} />
                <span className="bank-item-body">
                  <span className="bank-item-prompt">{q.question.prompt}</span>
                  <span className="muted bank-item-meta">
                    {q.gradeLevel ? `Grade ${q.gradeLevel} · ` : ''}
                    {q.tags.length > 0 ? `${q.tags.join(', ')} · ` : ''}
                    Answer: {answerText(q.question)}
                  </span>
                </span>
              </label>
              {q.mine && (
                <span className="saved-item-tools">
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    aria-pressed={q.shared}
                    disabled={busy === q.id}
                    onClick={() => void change(q, () => setQuestionShared(q.id, !q.shared))}
                  >
                    {q.shared ? 'Shared' : 'Share'}
                  </button>
                  <button
                    type="button"
                    className="button button--ghost button--small"
                    disabled={busy === q.id}
                    aria-label={`Delete "${q.question.prompt}" from your bank`}
                    onClick={() => void change(q, () => deleteSavedQuestion(q.id))}
                  >
                    Delete
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          disabled={selected.length === 0}
          onClick={() => {
            onAdd(selected.map((q) => q.question))
            setPicked(new Set())
          }}
        >
          Add {selected.length} {selected.length === 1 ? 'question' : 'questions'} to my set
        </button>
      </div>
    </>
  )
}
