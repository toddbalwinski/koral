import { useEffect, useRef, useState } from 'react'
import {
  canNotify,
  setNotify,
  useNow,
  useWorksheetJob,
  wantsNotify,
} from '@/app/hooks/useWorksheetJob'
import { GAME_TEMPLATE_LIST } from '@/games/templates'
import type { Subject } from '@/lib/labels'
import type { DraftQuestion } from '@/lib/questionSetDraft'
import {
  allowanceMessage,
  DRAFT_STAGE_LABELS,
  draftAllowance,
  draftProgress,
  profileFor,
  WORKSHEET_MAX_BYTES,
  WORKSHEET_TYPE,
} from '@/lib/worksheetImport'
import type { DraftAllowance, DraftStage } from '@/lib/worksheetImport'
import {
  acknowledgeWorksheetReview,
  clearWorksheetJob,
  isRunning,
  registerWorksheetPanel,
  startWorksheetJob,
} from '@/lib/worksheetJob'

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

/**
 * Upload a worksheet PDF; AI drafts questions that suit the chosen game, to review. The draft runs
 * outside this panel (lib/worksheetJob), so the teacher can close it and keep working.
 */
export function WorksheetImport({ gradeLevel, template, onAdd, onClose }: WorksheetImportProps) {
  const { job } = useWorksheetJob()
  const running = isRunning(job)
  const [file, setFile] = useState<File | null>(null)
  const [count, setCount] = useState(job?.input.count ?? 10)
  const [madeFor, setMadeFor] = useState<string>(
    job ? (job.input.template ?? '') : (template ?? ''),
  )
  const [pickError, setPickError] = useState<string | null>(null)
  const [allowance, setAllowance] = useState<DraftAllowance | null>(null)
  const [notify, setNotifyOn] = useState(wantsNotify)
  const [notifyNote, setNotifyNote] = useState<string | null>(null)
  const now = useNow(running)
  const profile = profileFor(madeFor || null)

  // Opened by Review on a finished draft: bring its result into view and focus.
  const [reviewing] = useState(() => job?.review === true && job.stage === 'done')
  const resultRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!reviewing) return
    // After the builder has opened its dialog (its effect runs after this one).
    const frame = requestAnimationFrame(() => {
      const result = resultRef.current
      const target = result?.querySelector<HTMLElement>('button') ?? result
      target?.scrollIntoView({ block: 'center' })
      target?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [reviewing])

  // The toast stays out of the way while this panel shows the draft.
  useEffect(() => registerWorksheetPanel(), [])
  useEffect(() => {
    if (job?.review) acknowledgeWorksheetReview()
  }, [job?.review])

  // What the teacher may draft: on opening, and again when a draft ends (and when a wait is over).
  const settled = !running
  useEffect(() => {
    if (!settled) return
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = () =>
      void draftAllowance().then((a) => {
        if (!live) return
        setAllowance(a)
        if (a && !a.allowed && a.retryAfter > 0 && a.retryAfter <= 600) {
          timer = setTimeout(load, a.retryAfter * 1000 + 500)
        }
      })
    load()
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [settled, job?.id])

  function pick(next: File | undefined) {
    setPickError(null)
    if (job && !running) clearWorksheetJob()
    if (next && next.type !== WORKSHEET_TYPE) {
      setFile(null)
      setPickError('Use a PDF.')
      return
    }
    if (next && next.size > WORKSHEET_MAX_BYTES) {
      setFile(null)
      setPickError('That file is too big. Keep it under 10 MB.')
      return
    }
    setFile(next ?? null)
  }

  async function toggleNotify(on: boolean) {
    const enabled = await setNotify(on)
    setNotifyOn(enabled)
    setNotifyNote(
      on && !enabled
        ? 'Your browser blocks notifications from Koral; allow them in its site settings.'
        : null,
    )
  }

  const blocked = !running && allowance !== null && !allowance.allowed
  const draft = job?.stage === 'done' ? job.draft : null
  const ready = draft?.questions.length ?? 0
  const madeForOther =
    draft && (job?.input.template ?? null) !== (template ?? null)
      ? (GAME_TEMPLATE_LIST.find((t) => t.id === job?.input.template)?.name ?? 'any game')
      : null
  const pct = job && running ? draftProgress(job.stage as DraftStage, now - job.stageAt) : 0
  const seconds = job && running ? Math.max(0, Math.round((now - job.startedAt) / 1000)) : 0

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
      <fieldset className="draft-fields" disabled={running}>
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
              if (job && !running) clearWorksheetJob()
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
      </fieldset>
      <div className="button-row">
        <button
          type="button"
          className="button button--primary"
          disabled={running || !file || blocked}
          onClick={() =>
            file && startWorksheetJob({ file, gradeLevel, count, template: madeFor || null })
          }
        >
          {running ? 'Drafting…' : 'Draft questions'}
        </button>
        {allowance && !blocked && !running && (
          <span className="muted draft-allowance">
            {allowance.leftToday} of {allowance.dailyLimit} drafts left today
            {allowance.leftThisHour < allowance.leftToday &&
              ` (${allowance.leftThisHour} more this hour)`}
          </span>
        )}
      </div>
      <div aria-live="polite">
        {blocked && allowance && <p className="draft-wait">{allowanceMessage(allowance)}</p>}
        {pickError && <p className="form-error">{pickError}</p>}
        {job && running && (
          <div className="draft-progress">
            <div className="draft-progress-head">
              <strong>{DRAFT_STAGE_LABELS[job.stage as DraftStage]}…</strong>
              <span className="muted num">{seconds} s</span>
            </div>
            <div
              className="draft-progress-track"
              role="progressbar"
              aria-label="Drafting questions"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              aria-valuetext={`${DRAFT_STAGE_LABELS[job.stage as DraftStage]}, about ${pct}%`}
            >
              <div className="draft-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <p className="muted">
              From {job.fileName}. Usually under half a minute (it gives up after about 2). You can
              close this, or the whole builder, and keep working: Koral tells you when the questions
              are ready.
            </p>
            {canNotify() && (
              <label className="switch-field">
                <input
                  type="checkbox"
                  role="switch"
                  checked={notify}
                  onChange={(e) => void toggleNotify(e.target.checked)}
                />
                <span>Also notify me if I switch to another tab or app</span>
              </label>
            )}
            {notifyNote && <p className="muted">{notifyNote}</p>}
          </div>
        )}
        {job?.stage === 'error' && (
          <div className="draft-error">
            <p className="form-error">{job.error}</p>
            {!blocked && (
              <button
                type="button"
                className="button button--secondary button--small"
                onClick={() => startWorksheetJob(job.input)}
              >
                Try {job.fileName} again
              </button>
            )}
          </div>
        )}
        {draft && (
          <div className="import-summary" ref={resultRef} tabIndex={-1}>
            <p>
              <strong>
                {ready === 0
                  ? 'No questions could be made from this worksheet'
                  : `${ready} ${ready === 1 ? 'question' : 'questions'} ready`}
              </strong>
              {` from ${job!.fileName}`}
              {draft.provider && ` · drafted with ${draft.provider}`}
            </p>
            {madeForOther && <p className="muted">Drafted for {madeForOther}.</p>}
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
            <div className="button-row">
              {ready > 0 && (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => {
                    onAdd(draft.questions, { title: draft.title, subject: draft.subject })
                    clearWorksheetJob()
                    onClose()
                  }}
                >
                  Add {ready} {ready === 1 ? 'question' : 'questions'}
                </button>
              )}
              <button
                type="button"
                className="button button--ghost"
                onClick={() => clearWorksheetJob()}
              >
                Discard
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
