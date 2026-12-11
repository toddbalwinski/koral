import { useEffect, useState } from 'react'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import type { Subject } from '@/lib/labels'
import type { DraftQuestion } from '@/lib/questionSetDraft'
import {
  draftFromWorksheet,
  profileFor,
  WORKSHEET_MAX_BYTES,
  WORKSHEET_TYPE,
} from '@/lib/worksheetImport'
import type { WorksheetDraft } from '@/lib/worksheetImport'

type Profile = ReturnType<typeof profileFor>

/** What the builder may take from a draft when the teacher hasn't filled it in. */
export type WorksheetSuggestions = { title: string; subject: Subject | null }

type WorksheetImportProps = {
  gradeLevel: number
  /** The game the questions are for, if one is chosen (a template id). */
  template?: string | null
  onAdd: (questions: DraftQuestion[], suggestions: WorksheetSuggestions) => void
  onClose: () => void
}

const KIND_NAMES: Record<string, string> = {
  choice: 'multiple choice',
  truefalse: 'true/false',
  blank: 'word-bank blanks',
  text: 'typed words',
  number: 'typed numbers',
  multi: 'pick all that apply',
  order: 'put in order',
  match: 'matching',
}

/** "a, b or c". */
function orList(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`
}

/** One line saying what the chosen game plays, so the teacher knows what to expect. */
function fitLine(profile: Profile): string {
  const game = profile.name === 'any game' ? 'any game' : profile.name
  const letters = `answers of up to ${profile.maxAnswer} letters`
  if (profile.kinds.length > 4)
    return `${game} plays every question type, typed answers and matching too, with ${letters}.`
  const kinds = orList(profile.kinds.map((k) => KIND_NAMES[k] ?? k))
  const fixed =
    profile.choices.min === profile.choices.max ? ` (${profile.choices.min} choices each)` : ''
  return `Questions will be ${kinds}${fixed} with ${letters}, so they play in ${game}.`
}

/** "Needs a question" → "needs a question", to follow a colon. */
function lower(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1)
}

/** Upload a worksheet PDF; AI drafts questions that suit the chosen game, to review. */
export function WorksheetImport({ gradeLevel, template, onAdd, onClose }: WorksheetImportProps) {
  const [file, setFile] = useState<File | null>(null)
  const [count, setCount] = useState(10)
  const [madeFor, setMadeFor] = useState<string>(template ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<WorksheetDraft | null>(null)
  const [seconds, setSeconds] = useState(0)
  const profile = profileFor(madeFor || null)

  // A running count while drafting, so a teacher can see it's still working.
  useEffect(() => {
    if (!busy) return
    const started = Date.now()
    const tick = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000)
    return () => clearInterval(tick)
  }, [busy])

  function pick(next: File | undefined) {
    setError(null)
    setDraft(null)
    if (next && next.type !== WORKSHEET_TYPE) {
      setFile(null)
      setError('Use a PDF.')
      return
    }
    if (next && next.size > WORKSHEET_MAX_BYTES) {
      setFile(null)
      setError('That file is too big. Keep it under 10 MB.')
      return
    }
    setFile(next ?? null)
  }

  async function run() {
    if (!file) return
    setSeconds(0)
    setBusy(true)
    setError(null)
    setDraft(null)
    try {
      setDraft(await draftFromWorksheet({ file, gradeLevel, count, template: madeFor || null }))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const ready = draft?.questions.length ?? 0
  return (
    <section className="card bank-picker question-import" aria-labelledby="worksheet-title">
      <div className="panel-head">
        <h3 id="worksheet-title">From a worksheet</h3>
        <button type="button" className="button button--ghost button--small" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="muted">
        Upload a blank worksheet as a PDF (no student names or work). AI drafts questions from it
        that suit your game; you check and edit them here before anything is saved.
      </p>
      <label className="field">
        <span>Worksheet PDF (up to 10 MB)</span>
        <input type="file" accept={WORKSHEET_TYPE} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      <label className="field">
        <span>Made for</span>
        <select
          value={madeFor}
          onChange={(e) => {
            setMadeFor(e.target.value)
            setDraft(null)
          }}
        >
          <option value="">Any game</option>
          {GAME_TEMPLATE_LIST.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <p className="muted" id="worksheet-fit">
        {fitLine(profile)}
      </p>
      <label className="field field--inline">
        <span>How many questions</span>
        <input
          type="number"
          min={1}
          max={30}
          value={count}
          onChange={(e) => setCount(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
        />
      </label>
      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          disabled={busy || !file}
          onClick={() => void run()}
        >
          {busy ? 'Drafting…' : 'Draft questions'}
        </button>
      </div>
      <div aria-live="polite">
        {busy && (
          <p className="muted">
            Writing questions… {seconds} s (usually under half a minute; it gives up after about 2
            minutes).
          </p>
        )}
        {error && <p className="form-error">{error}</p>}
        {draft && (
          <div className="import-summary">
            <p>
              <strong>
                {ready === 0
                  ? 'No questions could be made from this worksheet'
                  : `${ready} ${ready === 1 ? 'question' : 'questions'} ready`}
              </strong>
              {draft.provider && ` · drafted with ${draft.provider}`}
              {draft.leftToday !== null && ` · ${draft.leftToday} worksheet drafts left today`}
            </p>
            {ready === 0 && (
              <p className="muted">
                Check that the PDF has questions or problems on it (not just pictures), then try
                again or ask for fewer questions.
              </p>
            )}
            {draft.notes && <p>{draft.notes}</p>}
            {(draft.checks.length > 0 || draft.skipped.length > 0) && (
              <ul>
                {draft.checks.map((c, i) => (
                  <li key={`check-${i}`}>
                    Check “{c.prompt}”: {c.check}
                  </li>
                ))}
                {draft.skipped.map((s) => (
                  <li key={`skip-${s.row}`}>
                    Question {s.row} left out: {lower(s.reason)}
                  </li>
                ))}
              </ul>
            )}
            {ready > 0 && (
              <div className="button-row">
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => {
                    onAdd(draft.questions, { title: draft.title, subject: draft.subject })
                    onClose()
                  }}
                >
                  Add {ready} {ready === 1 ? 'question' : 'questions'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
