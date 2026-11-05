// Question pacing shared by every scene (context/game-design.md §3).
import type { PlayableQuestion } from '@/lib/types'

/** How long "Go!" shows after "Ready?". */
export const GO_MS = 600

/**
 * Reading time for a question: a base plus a little per character, capped. The first
 * question waits this long under "Ready?"; Reef Runner also adds it to later gates' approach.
 */
export function readingMs(question: Pick<PlayableQuestion, 'prompt' | 'choices'>): number {
  const chars = question.prompt.length + question.choices.join('').length
  return Math.min(1800 + chars * 12, 4500)
}

/** The choice position (0-3) for keys 1-4 on the top row or number pad, or null. */
export function choiceForKey(code: string, choiceCount: number): number | null {
  const digit = /^(?:Digit|Numpad)([1-4])$/.exec(code)
  if (!digit) return null
  const index = Number(digit[1]) - 1
  return index < choiceCount ? index : null
}
