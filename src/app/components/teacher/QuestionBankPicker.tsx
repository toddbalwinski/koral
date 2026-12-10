import { useMemo, useState } from 'react'
import { SavedQuestionList } from '@/app/components/teacher/SavedQuestionList'
import { useAsync } from '@/app/hooks/useAsync'
import { errorMessage } from '@/lib/errors'
import {
  BANK_SUBJECTS,
  filterBank,
  listQuestionBank,
  practiceTest,
  PRACTICE_TEST_SIZE,
  topicsFor,
} from '@/lib/questionBank'
import type { BankQuestion, BankSubject } from '@/lib/questionBank'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel, Question } from '@/lib/types'

type QuestionBankPickerProps = {
  /** Grade the filter starts on (the question set's grade). */
  initialGrade: GradeLevel
  onAdd: (questions: BankQuestion[]) => void
  /** Questions from the teacher's own bank, or shared by other teachers. */
  onAddSaved: (questions: Question[]) => void
  onClose: () => void
}

type Source = 'koral' | 'mine' | 'shared'

const SOURCES: { id: Source; label: string; about: string }[] = [
  {
    id: 'koral',
    label: 'Koral bank',
    about:
      'Ready-made questions by grade, subject, and topic. Added questions are copies you can edit.',
  },
  {
    id: 'mine',
    label: 'My questions',
    about: 'Questions you saved from your sets. Share one to let other teachers use it.',
  },
  {
    id: 'shared',
    label: 'Shared by teachers',
    about: 'Questions other Koral teachers shared. Check the answers before you use them.',
  },
]

/** Browse the labelled question bank and pick questions to copy into a set. */
export function QuestionBankPicker({
  initialGrade,
  onAdd,
  onAddSaved,
  onClose,
}: QuestionBankPickerProps) {
  const [source, setSource] = useState<Source>('koral')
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

  /** Selects an SOL practice test for the grade and subject: one question per strand in turn. */
  function pickPracticeTest() {
    if (grade === null || subject === null || !all) return
    setTopic(null)
    setSearch('')
    setPicked(new Set(practiceTest(all, grade, subject).map((q) => q.id)))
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
      <div className="bank-sources" role="group" aria-label="Where questions come from">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            type="button"
            className="button button--secondary button--small"
            aria-pressed={source === s.id}
            onClick={() => setSource(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="muted">{SOURCES.find((s) => s.id === source)!.about}</p>

      {source !== 'koral' ? (
        <SavedQuestionList
          key={source}
          source={source}
          initialGrade={initialGrade}
          onAdd={(questions) => {
            onAddSaved(questions)
            onClose()
          }}
        />
      ) : (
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
                  className="button button--secondary button--small"
                  onClick={pickPracticeTest}
                  disabled={grade === null || subject === null}
                  title={
                    grade === null || subject === null
                      ? 'Pick a grade and a subject first'
                      : undefined
                  }
                >
                  SOL practice test ({PRACTICE_TEST_SIZE})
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
                      <input
                        type="checkbox"
                        checked={picked.has(q.id)}
                        onChange={() => toggle(q.id)}
                      />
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
                onClose()
              }}
            >
              Add {selected.length} {selected.length === 1 ? 'question' : 'questions'} to my set
            </button>
          </div>
        </>
      )}
    </section>
  )
}
