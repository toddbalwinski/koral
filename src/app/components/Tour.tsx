import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { saveTourSeen } from '@/lib/profiles'
import { markTourSeen, placeCard } from '@/lib/tour'
import type { Box, TourId, TourStep } from '@/lib/tour'

type TourProps = {
  /** Remembered on the account and this device as soon as it opens. */
  id: TourId
  steps: readonly TourStep[]
  onClose: () => void
}

const PAD = 8

/** The element a step points at, if it's on the page and visible. */
function findTarget(step: TourStep): HTMLElement | null {
  const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? el : null
}

/**
 * A walkthrough of the screen: the page dims, a ring glides from one part to the next, and a card
 * says what it's for. Steps whose element isn't on screen (a phone layout, no review today) are skipped.
 */
export function Tour({ id, steps, onClose }: TourProps) {
  // The steps on the page. Parts load at different times, so look again for up to 1.5 s until all
  // are there, then keep whatever was found.
  const [shown, setShown] = useState<readonly TourStep[] | null>(null)
  const [index, setIndex] = useState(0)
  const [ring, setRing] = useState<Box | null>(null)
  const [cardAt, setCardAt] = useState<{ top: number; left: number } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const step = shown?.[index]

  // Measure the target and place the ring and the card (again on scroll and resize).
  const measure = useCallback(() => {
    const el = step && findTarget(step)
    if (!el || !card.current) return
    const r = el.getBoundingClientRect()
    const box = {
      top: r.top - PAD,
      left: r.left - PAD,
      width: r.width + PAD * 2,
      height: r.height + PAD * 2,
    }
    setRing(box)
    setCardAt(
      placeCard(
        box,
        { width: card.current.offsetWidth, height: card.current.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    )
  }, [step])

  // Before the effect below: the card can only be measured once the dialog is open.
  // A modal <dialog> keeps focus inside the card, makes the page behind inert, and on close puts
  // focus back where it was (the button that started it). Closed before unmounting so that happens.
  const open = shown !== null
  // Seen as soon as it's on screen: closing the tab halfway must not bring it back next time.
  useEffect(() => {
    if (!open) return
    markTourSeen(id)
    saveTourSeen(id).catch(() => {}) // this device still remembers
  }, [open, id])
  useLayoutEffect(() => {
    const el = dialog.current
    if (!open || !el) return
    el.showModal()
    // showModal focuses the first button (Skip tour); start on Next instead.
    next.current?.focus()
    return () => el.close()
  }, [open])

  useLayoutEffect(() => {
    const el = step && findTarget(step)
    if (!el) return
    el.scrollIntoView({ block: 'center', inline: 'nearest' })
    measure()
    next.current?.focus()
  }, [step, measure])

  useEffect(() => {
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [measure])

  useEffect(() => {
    let tries = 0
    const timer = window.setInterval(() => {
      const found = steps.filter((s) => findTarget(s))
      if (found.length === steps.length || ++tries >= 10) {
        window.clearInterval(timer)
        // Nothing to point at (the page changed): end quietly, without marking it seen.
        if (found.length === 0) onClose()
        else setShown(found)
      }
    }, 150)
    return () => window.clearInterval(timer)
  }, [steps, onClose])
  if (!shown || !step) return null

  const last = index === shown.length - 1
  return (
    <dialog
      ref={dialog}
      className="tour"
      aria-labelledby="tour-title"
      aria-describedby="tour-body"
      onCancel={(e) => {
        // Escape: end the tour rather than leave a closed, mounted dialog.
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, shown.length - 1))
        else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0))
      }}
    >
      <div
        className="tour-ring"
        style={ring ?? { top: '50%', left: '50%', width: 0, height: 0 }}
        aria-hidden="true"
      />
      {/* Unplaced, the card is see-through rather than hidden, so Next can take focus at once. */}
      <div ref={card} className="tour-card" style={cardAt ?? { opacity: 0 }}>
        <ol className="tour-progress" aria-hidden="true">
          {shown.map((s, i) => (
            <li
              key={s.target}
              className={i === index ? 'is-now' : i < index ? 'is-done' : undefined}
            />
          ))}
        </ol>
        {/* Focus stays on Next, so announce each new step. */}
        <div aria-live="polite">
          <h2 className="tour-title" id="tour-title">
            {step.title}
          </h2>
          <p className="tour-body" id="tour-body">
            {step.body}
          </p>
        </div>
        <div className="tour-actions">
          <button type="button" className="button button--ghost button--small" onClick={onClose}>
            Skip tour
          </button>
          <span className="tour-step num">
            <span className="visually-hidden">Step </span>
            {index + 1}
            <span aria-hidden="true"> / </span>
            <span className="visually-hidden"> of </span>
            {shown.length}
          </span>
          {index > 0 && (
            <button
              type="button"
              className="button button--secondary button--small"
              onClick={() => setIndex(index - 1)}
            >
              Back
            </button>
          )}
          <button
            ref={next}
            type="button"
            className="button button--primary button--small"
            onClick={() => (last ? onClose() : setIndex(index + 1))}
          >
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
