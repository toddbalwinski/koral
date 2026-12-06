import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { markTourSeen, placeCard } from '@/lib/tour'
import type { Box, TourStep } from '@/lib/tour'

type TourProps = {
  /** Remembered per device once finished or skipped ("teacher", "student"). */
  id: string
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
  // The steps on the page. Parts load at different times, so look again for up to 3 s until all
  // are there, then keep whatever was found.
  const [shown, setShown] = useState<readonly TourStep[] | null>(null)
  const [index, setIndex] = useState(0)
  const [ring, setRing] = useState<Box | null>(null)
  const [cardAt, setCardAt] = useState<{ top: number; left: number } | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const step = shown?.[index]

  const close = useCallback(() => {
    markTourSeen(id)
    onClose()
  }, [id, onClose])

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
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, (shown?.length ?? 1) - 1))
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0))
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [close, shown])

  useEffect(() => {
    let tries = 0
    const timer = window.setInterval(() => {
      const found = steps.filter((s) => findTarget(s))
      if (found.length === steps.length || ++tries >= 20) {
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
    <div className="tour" role="presentation">
      <div
        className="tour-ring"
        style={ring ?? { top: '50%', left: '50%', width: 0, height: 0 }}
        aria-hidden="true"
      />
      <div
        ref={card}
        className="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        style={cardAt ?? { visibility: 'hidden' }}
      >
        <ol className="tour-progress" aria-label={`Step ${index + 1} of ${shown.length}`}>
          {shown.map((s, i) => (
            <li
              key={s.target}
              className={i === index ? 'is-now' : i < index ? 'is-done' : undefined}
            />
          ))}
        </ol>
        <h2 className="tour-title" id="tour-title">
          {step.title}
        </h2>
        <p className="tour-body" id="tour-body">
          {step.body}
        </p>
        <div className="tour-actions">
          <button type="button" className="button button--ghost button--small" onClick={close}>
            Skip tour
          </button>
          <span className="tour-step num">
            {index + 1} / {shown.length}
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
            onClick={() => (last ? close() : setIndex(index + 1))}
          >
            {last ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
