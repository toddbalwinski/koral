import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DraftInput, DraftStage, WorksheetDraft } from '@/lib/worksheetImport'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const job = await import('@/lib/worksheetJob')
const { allowanceMessage, draftProgress, waitWords } = await import('@/lib/worksheetImport')

const input: DraftInput = {
  file: new File(['%PDF'], 'sheet.pdf', { type: 'application/pdf' }),
  gradeLevel: 5,
  count: 8,
  template: 'puffer-launch',
}
const draft = { questions: [], checks: [], skipped: [] } as unknown as WorksheetDraft

/** A draft the test finishes by hand. */
function controlled() {
  let stage: (s: DraftStage) => void = () => {}
  let resolve: (d: WorksheetDraft) => void = () => {}
  let reject: (e: unknown) => void = () => {}
  const run = (_: DraftInput, onStage: (s: DraftStage) => void) => {
    stage = onStage
    return new Promise<WorksheetDraft>((res, rej) => {
      resolve = res
      reject = rej
    })
  }
  return {
    run,
    stage: (s: DraftStage) => stage(s),
    resolve: (d = draft) => resolve(d),
    reject: (e: unknown) => reject(e),
  }
}

const state = () => job.getWorksheetJobState()
const settle = () => new Promise((r) => setTimeout(r, 0))

beforeEach(() => job.resetWorksheetJob())

describe('worksheet job', () => {
  it('runs one draft through its stages to done', async () => {
    const c = controlled()
    let t = 1000
    expect(job.startWorksheetJob(input, c.run, () => t)).toBe(true)
    expect(state().job).toMatchObject({ stage: 'reading', fileName: 'sheet.pdf', startedAt: 1000 })
    expect(job.isRunning(state().job)).toBe(true)
    t = 1500
    c.stage('drafting')
    expect(state().job).toMatchObject({ stage: 'drafting', stageAt: 1500 })
    // Only one at a time.
    expect(job.startWorksheetJob(input, controlled().run)).toBe(false)
    c.resolve()
    await settle()
    expect(state().job).toMatchObject({ stage: 'done', draft, error: null })
    expect(job.isRunning(state().job)).toBe(false)
  })

  it('keeps the error for the teacher, and can start again after it', async () => {
    const c = controlled()
    job.startWorksheetJob(input, c.run)
    c.reject(new Error('The question writer is busy. Try again in a minute.'))
    await settle()
    expect(state().job).toMatchObject({
      stage: 'error',
      error: 'The question writer is busy. Try again in a minute.',
    })
    expect(job.startWorksheetJob(input, controlled().run)).toBe(true)
  })

  it('ignores a reply that arrives after the draft was discarded', async () => {
    const c = controlled()
    job.startWorksheetJob(input, c.run)
    job.clearWorksheetJob()
    c.resolve()
    await settle()
    expect(state().job).toBeNull()
  })

  it('tells subscribers about every change', async () => {
    const c = controlled()
    const seen = vi.fn()
    const stop = job.subscribeWorksheetJob(seen)
    job.startWorksheetJob(input, c.run)
    c.stage('drafting')
    c.resolve()
    await settle()
    stop()
    expect(seen).toHaveBeenCalledTimes(3)
  })

  it('asks the newest review target to show the draft', () => {
    job.startWorksheetJob(input, controlled().run)
    const form = vi.fn()
    const builder = vi.fn()
    const stopForm = job.registerReviewTarget(form)
    const stopBuilder = job.registerReviewTarget(builder)
    expect(state().targets).toBe(2)
    job.hideWorksheetToast()
    job.requestWorksheetReview()
    expect(builder).toHaveBeenCalledOnce()
    expect(form).not.toHaveBeenCalled()
    expect(state().job).toMatchObject({ review: true, toastHidden: false })
    job.acknowledgeWorksheetReview()
    expect(state().job?.review).toBe(false)
    stopBuilder()
    job.requestWorksheetReview()
    expect(form).toHaveBeenCalledOnce()
    stopForm()
    expect(state().targets).toBe(0)
  })

  it('counts upload panels on screen', () => {
    const a = job.registerWorksheetPanel()
    const b = job.registerWorksheetPanel()
    expect(state().panels).toBe(2)
    a()
    b()
    expect(state().panels).toBe(0)
  })
})

describe('draft progress', () => {
  it('moves forward through the stages and never claims to be done early', () => {
    expect(draftProgress('reading', 0)).toBe(0)
    expect(draftProgress('reading', 5000)).toBeLessThanOrEqual(8)
    expect(draftProgress('drafting', 0)).toBe(8)
    const usual = draftProgress('drafting', 8000)
    expect(usual).toBeGreaterThan(40)
    expect(usual).toBeLessThan(60)
    expect(draftProgress('drafting', 90_000)).toBeLessThanOrEqual(90)
    expect(draftProgress('drafting', 30_000)).toBeGreaterThan(usual)
    expect(draftProgress('checking', 0)).toBe(95)
    expect(draftProgress('done', 0)).toBe(100)
    expect(draftProgress('drafting', -50)).toBe(8)
  })
})

describe('draft limits', () => {
  it('says how long to wait like wait_words() in SQL', () => {
    expect(waitWords(30)).toBe('a minute')
    expect(waitWords(60)).toBe('a minute')
    expect(waitWords(61)).toBe('about 2 minutes')
    expect(waitWords(600)).toBe('about 10 minutes')
    expect(waitWords(3700)).toBe('about an hour')
    expect(waitWords(4 * 3600 - 100)).toBe('about 4 hours')
  })

  it('explains each limit', () => {
    const base = { leftToday: 5, dailyLimit: 20, leftThisHour: 0, hourlyLimit: 8, retryAfter: 600 }
    expect(allowanceMessage({ ...base, allowed: true, reason: null, retryAfter: 0 })).toBeNull()
    expect(allowanceMessage({ ...base, allowed: false, reason: 'hour' })).toBe(
      'You can draft 8 worksheets an hour. Try again in about 10 minutes.',
    )
    expect(allowanceMessage({ ...base, allowed: false, reason: 'day', retryAfter: 7200 })).toBe(
      "You've used today's 20 worksheet drafts. Try again in about 2 hours.",
    )
    expect(allowanceMessage({ ...base, allowed: false, reason: 'running' })).toMatch(
      /still being drafted/,
    )
    expect(allowanceMessage({ ...base, allowed: false, reason: 'busy' })).toMatch(
      /Lots of teachers/,
    )
  })
})
