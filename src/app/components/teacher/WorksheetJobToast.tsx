import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useNow, useWorksheetJob, wantsNotify } from '@/app/hooks/useWorksheetJob'
import { DRAFT_STAGE_LABELS, draftProgress } from '@/lib/worksheetImport'
import type { DraftStage } from '@/lib/worksheetImport'
import {
  clearWorksheetJob,
  hideWorksheetToast,
  isRunning,
  requestWorksheetReview,
} from '@/lib/worksheetJob'

// A modal dialog (the question builder) makes the rest of the page inert, so the toast moves into
// whichever dialog is open; otherwise it sits on the page.
function subscribeDialogs(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['open'],
  })
  return () => observer.disconnect()
}
const noSubscribe = () => () => {}
const openDialog = () => document.querySelector<HTMLElement>('dialog[open]')

/**
 * The worksheet draft, wherever the teacher is: progress while it runs (when its panel is closed),
 * then "N questions ready" with Review. When it ends while the teacher is in another tab, a browser
 * notification (if they turned it on) and a mark in the tab's title.
 */
export function WorksheetJobToast() {
  const { job, panels, targets } = useWorksheetJob()
  const running = isRunning(job)
  const shown = job !== null && panels === 0 && !job.toastHidden
  const now = useNow(running && shown)
  const host = useSyncExternalStore(shown ? subscribeDialogs : noSubscribe, openDialog)
  const told = useRef<number | null>(null)

  // Leaving the page loses a running draft (it lives in this tab): ask first.
  useEffect(() => {
    if (!running) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [running])

  // When it ends while the teacher is elsewhere: tell them.
  useEffect(() => {
    if (!job || running || told.current === job.id) return
    told.current = job.id
    if (document.visibilityState !== 'hidden') return
    const count = job.draft?.questions.length ?? 0
    const ok = job.stage === 'done' && count > 0
    const title = ok
      ? `${count} ${count === 1 ? 'question' : 'questions'} ready`
      : "Couldn't draft questions"
    if (wantsNotify()) {
      const note = new Notification(`Koral: ${title}`, {
        body: ok ? `From ${job.fileName}. Click to review them.` : (job.error ?? job.fileName),
        tag: 'koral-worksheet',
      })
      note.onclick = () => {
        window.focus()
        if (ok) requestWorksheetReview()
        note.close()
      }
    }
    const original = document.title
    document.title = `${ok ? '✓' : '!'} ${title} · ${original}`
    const restore = () => {
      if (document.visibilityState !== 'visible') return
      document.title = original
      document.removeEventListener('visibilitychange', restore)
    }
    document.addEventListener('visibilitychange', restore)
  }, [job, running])

  if (!shown || !job) return null
  const count = job.draft?.questions.length ?? 0
  let body: ReactNode
  if (running) {
    const stage = job.stage as DraftStage
    const pct = draftProgress(stage, now - job.stageAt)
    body = (
      <>
        <div className="draft-toast-text">
          <strong>{DRAFT_STAGE_LABELS[stage]}…</strong>
          <span className="muted draft-toast-file">{job.fileName}</span>
        </div>
        <div
          className="draft-progress-track"
          role="progressbar"
          aria-label="Drafting questions"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
        >
          <div className="draft-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="button-row">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={hideWorksheetToast}
          >
            Hide
          </button>
        </div>
      </>
    )
  } else if (job.stage === 'done' && count > 0) {
    body = (
      <>
        <div className="draft-toast-text">
          <strong>
            {count} {count === 1 ? 'question' : 'questions'} ready
          </strong>
          <span className="muted draft-toast-file">From {job.fileName}</span>
        </div>
        {targets === 0 && (
          <p className="muted">
            To add them, open Write questions in a new game, or Edit questions on a game.
          </p>
        )}
        <div className="button-row">
          {targets > 0 && (
            <button
              type="button"
              className="button button--primary button--small"
              onClick={requestWorksheetReview}
            >
              Review
            </button>
          )}
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={hideWorksheetToast}
          >
            Later
          </button>
        </div>
      </>
    )
  } else {
    body = (
      <>
        <div className="draft-toast-text">
          <strong>Couldn't draft questions</strong>
          <span className="muted">
            {job.stage === 'done' ? `Nothing usable came from ${job.fileName}.` : job.error}
          </span>
        </div>
        <div className="button-row">
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={clearWorksheetJob}
          >
            Close
          </button>
        </div>
      </>
    )
  }
  return createPortal(
    <div className="draft-toast" role="status" aria-label="Worksheet draft">
      {body}
    </div>,
    host ?? document.body,
  )
}
