import { useMemo, useState } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { errorMessage } from '@/lib/errors'
import { BANK_SUBJECTS, filterBank, listQuestionBank, topicsFor } from '@/lib/questionBank'
import type { BankQuestion, BankSubject } from '@/lib/questionBank'
import type { GradeLevel } from '@/lib/types'

type QuestionBankPickerProps = {
  /** Grade the filter starts on (the question set's grade). */
  initialGrade: GradeLevel
  onAdd: (questions: BankQuestion[]) => void
  onClose: () => void
}

/** Browse the labelled question bank and pick questions to copy into a set. */
export function QuestionBankPicker({ initialGrade, onAdd, onClose }: QuestionBankPickerProps) {
  const bank = useAsync(listQuestionBank, [])
  const [grade, setGrade] = useState<GradeLevel | null>(initialGrade)
  const [subject, setSubject] = useState<BankSubject | null>(null)
  const [topic, setTopic] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())

  const all = bank.data
  const topics = useMemo(() => topicsFor(all ?? [], grade, subject), [all, grade, subject])
  const shown = useMemo(
    () => filterBank(all ?? [], { grade, subject, topic, search }),
    [all, grade, subject, topic, search],
  )
  const selected = (all ?? []).filter((q) => picked.has(q.id))

  function toggle(id: string) {
    const next = new Set(picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setPicked(next)
  }

  function selectShown() {
    setPicked(new Set([...picked, ...shown.map((q) => q.id)]))
  }

  return (
    <section className="card bank-picker" aria-label="Question bank">
      <div className="panel-head">
        <h3>Question bank</h3>
        <button type="button" className="button button--ghost button--small" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="muted">
        Ready-made questions by grade, subject, and topic. Added questions are copies you can edit.
      </p>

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
            <option value={3}>Grade 3</option>
            <option value={4}>Grade 4</option>
            <option value={5}>Grade 5</option>
          </select>
        </label>
        <label className="field">
          <span>Subject</span>
          <select
            value={subject ?? ''}
            onChange={(e) => {
              setSubject((e.target.value || null) as BankSubject | null)
              setTopic(null)
            }}
          >
            <option value="">All subjects</option>
            {BANK_SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Topic</span>
          <select value={topic ?? ''} onChange={(e) => setTopic(e.target.value || null)}>
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t.topic} value={t.topic}>
                {t.topic} ({t.count})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Search</span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. fractions, rocks"
          />
        </label>
      </div>

      {bank.loading && <p className="muted">Loading the question bank…</p>}
      {bank.error ? (
        <p className="form-error" role="alert">
          Couldn't load the question bank: {errorMessage(bank.error)}
        </p>
      ) : null}

      {all && (
        <>
          <div className="button-row">
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={selectShown}
              disabled={shown.length === 0}
            >
              Select all {shown.length} shown
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={() => setPicked(new Set())}
              disabled={picked.size === 0}
            >
              Clear
            </button>
          </div>
          <ul className="bank-list">
            {shown.length === 0 && <li className="muted">No questions match these filters.</li>}
            {shown.map((q) => (
              <li key={q.id}>
                <label className="bank-item">
                  <input type="checkbox" checked={picked.has(q.id)} onChange={() => toggle(q.id)} />
                  <span className="bank-item-body">
                    <span className="bank-item-prompt">{q.prompt}</span>
                    <span className="muted bank-item-meta">
                      Grade {q.gradeLevel} · {q.topic} · Answer:{' '}
                      {q.answer ?? (q.answerIndex === null ? '' : q.choices[q.answerIndex])}
                      {q.answer !== null && ' (typed)'}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          disabled={selected.length === 0}
          onClick={() => {
            onAdd(selected)
            setPicked(new Set())
          }}
        >
          Add {selected.length} {selected.length === 1 ? 'question' : 'questions'} to my set
        </button>
      </div>
    </section>
  )
}
