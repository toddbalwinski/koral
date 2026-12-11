// One worksheet draft at a time, kept outside React so it carries on while the teacher closes the
// panel or the builder and does something else. The upload panel starts it and shows it; a toast
// (WorksheetJobToast) shows it everywhere else and says when it's done; "Review" asks the open
// builder (or the new-game form) to open the panel with the result. Lost on reload.
import { draftFromWorksheet } from '@/lib/worksheetImport'
import type { DraftInput, DraftStage, WorksheetDraft } from '@/lib/worksheetImport'

export type WorksheetJob = {
  id: number
  fileName: string
  input: DraftInput
  stage: DraftStage | 'done' | 'error'
  startedAt: number
  /** When the current stage began (for the progress bar). */
  stageAt: number
  finishedAt: number | null
  draft: WorksheetDraft | null
  error: string | null
  /** The teacher asked to see the result: a builder opens its worksheet panel. */
  review: boolean
  /** The teacher closed the toast (the panel still shows the result). */
  toastHidden: boolean
}

export type WorksheetJobState = {
  job: WorksheetJob | null
  /** Upload panels on screen (the toast stays out of their way). */
  panels: number
  /** Places that can show a finished draft (an open builder, a new-game form writing questions). */
  targets: number
}

type Run = (input: DraftInput, onStage: (stage: DraftStage) => void) => Promise<WorksheetDraft>

let state: WorksheetJobState = { job: null, panels: 0, targets: 0 }
let nextId = 1
const listeners = new Set<() => void>()
/** Review targets, newest last; Review asks the newest to show the draft. */
const reviewers: (() => void)[] = []

function set(next: Partial<WorksheetJobState>) {
  state = { ...state, ...next }
  for (const listener of listeners) listener()
}

function update(id: number, changes: Partial<WorksheetJob>) {
  if (state.job?.id !== id) return // discarded or replaced meanwhile
  set({ job: { ...state.job, ...changes } })
}

export function getWorksheetJobState(): WorksheetJobState {
  return state
}

export function subscribeWorksheetJob(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function isRunning(job: WorksheetJob | null): boolean {
  return job !== null && job.stage !== 'done' && job.stage !== 'error'
}

/** Starts a draft unless one is running; returns whether it started. */
export function startWorksheetJob(
  input: DraftInput,
  run: Run = draftFromWorksheet,
  now: () => number = Date.now,
): boolean {
  if (isRunning(state.job)) return false
  const id = nextId++
  const started = now()
  set({
    job: {
      id,
      fileName: input.file.name,
      input,
      stage: 'reading',
      startedAt: started,
      stageAt: started,
      finishedAt: null,
      draft: null,
      error: null,
      review: false,
      toastHidden: false,
    },
  })
  run(input, (stage) => update(id, { stage, stageAt: now() })).then(
    (draft) => update(id, { stage: 'done', draft, finishedAt: now(), stageAt: now() }),
    (e: unknown) =>
      update(id, {
        stage: 'error',
        error: e instanceof Error ? e.message : String(e),
        finishedAt: now(),
        stageAt: now(),
      }),
  )
  return true
}

/** Forgets the draft (added to a set, discarded, or an error read). A late reply is ignored. */
export function clearWorksheetJob() {
  if (state.job) set({ job: null })
}

/**
 * The teacher wants to see the finished draft: the newest review target shows it (a builder opens
 * its worksheet panel; the new-game form opens its builder, which opens the panel because `review`
 * is set). With no target, `review` waits for the next builder to open.
 */
export function requestWorksheetReview() {
  if (!state.job) return
  set({ job: { ...state.job, review: true, toastHidden: false } })
  reviewers.at(-1)?.()
}

/** A panel is showing the result now. */
export function acknowledgeWorksheetReview() {
  if (state.job?.review) set({ job: { ...state.job, review: false } })
}

export function hideWorksheetToast() {
  if (state.job) set({ job: { ...state.job, toastHidden: true } })
}

/** An upload panel is on screen until the returned function is called. */
export function registerWorksheetPanel(): () => void {
  set({ panels: state.panels + 1 })
  return () => set({ panels: state.panels - 1 })
}

/**
 * A place that can show a finished draft is on screen until the returned function is called;
 * `onReview` runs when the teacher asks to review it.
 */
export function registerReviewTarget(onReview: () => void): () => void {
  reviewers.push(onReview)
  set({ targets: reviewers.length })
  return () => {
    const i = reviewers.lastIndexOf(onReview)
    if (i >= 0) reviewers.splice(i, 1)
    set({ targets: reviewers.length })
  }
}

/** Tests only: back to no job. */
export function resetWorksheetJob() {
  state = { job: null, panels: 0, targets: 0 }
  reviewers.length = 0
}
