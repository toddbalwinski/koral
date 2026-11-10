import { useState } from 'react'
import { parseRows } from '@/lib/csv'
import { importQuestions } from '@/lib/questionImport'
import type { DraftQuestion } from '@/lib/questionSetDraft'

type QuestionImportProps = {
  onAdd: (questions: DraftQuestion[]) => void
  onClose: () => void
}

const EXAMPLE = `7 x 8?, 56, 54, 58, 48
The sun is a star., True, False
The cat ___ on the mat., sat, sit
___ is the red planet., Mars
Half of 9?, 9/2`

/** Paste rows from a spreadsheet, or pick a CSV file, and add them as questions. */
export function QuestionImport({ onAdd, onClose }: QuestionImportProps) {
  const [text, setText] = useState('')
  const [fileError, setFileError] = useState<string | null>(null)
  const result = text.trim() ? importQuestions(parseRows(text)) : null

  async function readFile(file: File | undefined) {
    if (!file) return
    setFileError(null)
    if (file.size > 1_000_000) {
      setFileError('That file is too big. Keep it under 1 MB.')
      return
    }
    setText(await file.text())
  }

  return (
    <section className="card bank-picker question-import" aria-labelledby="import-title">
      <div className="panel-head">
        <h3 id="import-title">Import from a spreadsheet</h3>
        <button type="button" className="button button--ghost button--small" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="muted">
        One question per row: the question, the right answer, then up to three wrong answers. One
        answer with ___ in the question makes a typed fill-in-the-blank; one number makes a number
        answer; True and False make a true/false question.
      </p>
      <label className="field">
        <span>Paste rows from Google Sheets or Excel, or type them with commas</span>
        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          spellCheck={false}
        />
      </label>
      <label className="field">
        <span>Or choose a CSV file</span>
        <input
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/plain"
          onChange={(e) => void readFile(e.target.files?.[0])}
        />
        {fileError && <small className="form-error">{fileError}</small>}
      </label>
      {result && (
        <div className="import-summary" aria-live="polite">
          <p>
            <strong>
              {result.questions.length} {result.questions.length === 1 ? 'question' : 'questions'}{' '}
              ready
            </strong>
            {result.skipped.length > 0 && ` · ${result.skipped.length} row notes`}
          </p>
          {result.skipped.length > 0 && (
            <ul>
              {result.skipped.map((s) => (
                <li key={`${s.row}-${s.reason}`}>
                  Row {s.row}: {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          disabled={!result || result.questions.length === 0}
          onClick={() => {
            if (result) onAdd(result.questions)
            onClose()
          }}
        >
          Add {result?.questions.length || ''}{' '}
          {result?.questions.length === 1 ? 'question' : 'questions'}
        </button>
      </div>
    </section>
  )
}
