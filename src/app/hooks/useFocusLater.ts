import { useEffect, useRef } from 'react'

/**
 * Focus an element (and scroll its card into view) after the next render, when it may not
 * exist yet: a new question, a new choice, or the button left after a move.
 */
export function useFocusLater() {
  const pending = useRef<{ id: string; card?: string } | null>(null)
  useEffect(() => {
    if (!pending.current) return
    const { id, card } = pending.current
    pending.current = null
    if (card) document.getElementById(card)?.scrollIntoView({ block: 'start' })
    document.getElementById(id)?.focus({ preventScroll: Boolean(card) })
  })
  return (id: string, card?: string) => {
    pending.current = { id, card }
  }
}
