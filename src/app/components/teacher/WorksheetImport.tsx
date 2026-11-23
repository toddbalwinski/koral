import { useState } from 'react'
import type { DraftQuestion } from '@/lib/questionSetDraft'
import { draftFromWorksheet, WORKSHEET_MAX_BYTES, WORKSHEET_TYPES } from '@/lib/worksheetImport'
import type { WorksheetDraft } from '@/lib/worksheetImport'

type WorksheetImportProps = {
  gradeLevel: number
  onAdd: (questions: DraftQuestion[]) => void
  onClose: () => void
}

/** Upload a worksheet (PDF or photo) or paste its text; Claude drafts questions to review. */
export function WorksheetImport({ gradeLevel, onAdd, onClose }: WorksheetImportProps) {
  const [file, setFile] = useState<File | null>(null)
  const [text, setText] = useState('')
  const [count, setCount] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState<WorksheetDraft | null>(null)

  function pick(next: File | undefined) {
    setError(null)
    setDraft(null)
    if (next && next.size > WORKSHEET_MAX_BYTES) {
      setFile(null)
      setError('That file is too big. Keep it under 10 MB.')
      return
    }
    setFile(next ?? null)
  }

  async function run() {
    setBusy(true)
    setError(null)
    setDraft(null)
    try {
      setDraft(await draftFromWorksheet({ file: file ?? undefined, text, gradeLevel, count }))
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
        Upload a worksheet as a PDF or a photo, or paste its text. Claude drafts questions from it;
        you check and edit them here before anything is saved.
      </p>
      <label className="field">
        <span>Worksheet file (PDF or picture, up to 10 MB)</span>
        <input type="file" accept={WORKSHEET_TYPES} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {!file && (
        <label className="field">
          <span>Or paste the worksheet's text</span>
          <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
      )}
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
          disabled={busy || (!file && !text.trim())}
          onClick={() => void run()}
        >
          {busy ? 'Reading your worksheet…' : 'Draft questions'}
        </button>
      </div>
      <div aria-live="polite">
        {busy && <p className="muted">This takes about half a minute.</p>}
        {error && <p className="form-error">{error}</p>}
        {draft && (
          <div className="import-summary">
            <p>
              <strong>
                {ready} {ready === 1 ? 'question' : 'questions'} ready
              </strong>
              {draft.leftToday !== null && ` · ${draft.leftToday} worksheet drafts left today`}
            </p>
            {draft.notes && <p>{draft.notes}</p>}
            {(draft.checks.length > 0 || draft.skipped.length > 0) && (
              <ul>
                {draft.checks.map((c) => (
                  <li key={`check-${c.prompt}`}>
                    Check “{c.prompt}”: {c.check}
                  </li>
                ))}
                {draft.skipped.map((s) => (
                  <li key={`skip-${s.row}`}>
                    Question {s.row} left out: {s.reason}
                  </li>
                ))}
              </ul>
            )}
            <div className="button-row">
              <button
                type="button"
                className="button button--primary"
                disabled={ready === 0}
                onClick={() => {
                  onAdd(draft.questions)
                  onClose()
                }}
              >
                Add {ready} {ready === 1 ? 'question' : 'questions'}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
