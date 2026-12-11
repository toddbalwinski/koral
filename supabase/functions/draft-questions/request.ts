// Reading the teacher's request: the worksheet and its text, the game, grade and question count.
// Pure, so draft_test.ts checks it without a server.
import { DRAFT_LIMITS, profileFor } from '../_shared/drafting.ts'
import type { GameProfile } from '../_shared/drafting.ts'

const MAX_BYTES = 10 * 1024 * 1024
const MAX_QUESTIONS = 30
/** Less text than this and the PDF is probably a scan: only providers that read the PDF can help. */
const MIN_TEXT = 80

export type Body = {
  file?: { data: string; mediaType: string }
  /** The worksheet's text, read in the browser (for providers that only take text). */
  text?: unknown
  /** The game the questions are for (a template id); anything else means any game. */
  template?: unknown
  gradeLevel?: number
  count?: number
}

export type DraftRequest = {
  gradeLevel: number
  count: number
  pdfBase64: string
  /** Trimmed and capped; '' when the browser sent none. */
  text: string
  /** Enough text for providers that only read text. */
  hasText: boolean
  profile: GameProfile
  /** For the ai_calls log. */
  template: string | null
}

/** The request to draft from, or what to tell the teacher (always a 400). */
export function readRequest(body: Body): DraftRequest | { error: string } {
  // Koral's grades (3-7) with room to grow; anything else would go into the prompt as written.
  const gradeLevel = Number.isInteger(body.gradeLevel)
    ? Math.min(Math.max(body.gradeLevel!, 1), 10)
    : 4
  const count = Math.min(Math.max(Number(body.count) || 10, 1), MAX_QUESTIONS)
  const file = body.file
  if (!file || typeof file.data !== 'string' || !file.data) {
    return { error: 'Add a worksheet PDF.' }
  }
  if (file.mediaType !== 'application/pdf') {
    return { error: 'Use a PDF.' }
  }
  if ((file.data.length * 3) / 4 > MAX_BYTES) {
    return { error: 'That file is too big. Keep it under 10 MB.' }
  }
  const text = typeof body.text === 'string' ? body.text.slice(0, DRAFT_LIMITS.text).trim() : ''
  return {
    gradeLevel,
    count,
    pdfBase64: file.data,
    text,
    hasText: text.length >= MIN_TEXT,
    profile: profileFor(body.template),
    template: typeof body.template === 'string' ? body.template.slice(0, 40) : null,
  }
}
