import type { Scene } from 'phaser'
import type { WorldLive } from '@/games/reef-world/types'
import type { AnswerResult, AnswerSubmission, GameResult, ScoreUpdate } from '@/lib/types'

// Events between React components and Phaser scenes. A plain emitter, not Phaser's: React screens import
// this eagerly (the reef page), and importing Phaser here put the whole engine in the main bundle.
type Handler = (payload: never) => void
const listeners = new Map<string, Set<Handler>>()

export type GameEventMap = {
  'current-scene-ready': Scene
  /** Game → React: a new question is on screen (for read-aloud). Choices in the order shown. */
  'question-shown': { prompt: string; choices: string[] }
  /** Game → React: a question's clock started (the server records it, for its own timing check). */
  'question-timed': { questionId: string; round: number }
  /** Game → React: the player picked an answer. React grades it and replies with one of the next two. */
  answer: AnswerSubmission
  /**
   * Game → React: a typed question (a word or a number) is up, so React shows its answer panel
   * over the canvas; null hides the panel when the game moves on.
   */
  'typed-question': { questionId: string; prompt: string; type: 'text' | 'number' } | null
  /** React → game: the player's typed answer for the question in the panel. */
  'typed-answer': { text: string }
  /** React → game: how the answer was graded. */
  'answer-result': AnswerResult
  /** React → game: grading failed (e.g. offline), so the player should try again. */
  'answer-failed': { questionId: string }
  'score-changed': ScoreUpdate
  'game-complete': GameResult
  /** React → reef world: what changed while it is open (items, lit-up plots, selection). */
  'world-live': WorldLive
  /** Reef world → React: a lit-up plot was tapped. */
  'plot-selected': string
  /** Reef world → React: a placed thing was tapped (its placement id). */
  'item-selected': string
  /** Reef world → React: the sea was tapped while picking a spot (world units). */
  'spot-selected': { x: number; y: number }
  /** React → reef world: swim (or move the teacher's camera) to this world point. */
  'swim-to': { x: number; y: number }
  /** React → reef world: start (true) or stop (false) the district tour. */
  tour: boolean
  /** Reef world → React: where the swimmer is, a few times a second (for the minimap). */
  'fish-moved': { x: number; y: number }
  /** Reef world → React: the tour arrived somewhere (for an announcement). */
  'tour-stop': { name: string }
  /** Reef world → React: the tour finished or was interrupted. */
  'tour-ended': null
  /** React → reef world: take a photo; the world answers with photo-taken. */
  photo: null
  /** Reef world → React: a PNG of the current view (a data URL). */
  'photo-taken': string
}

export function emitGameEvent<K extends keyof GameEventMap>(
  event: K,
  payload: GameEventMap[K],
): void {
  // A copy, so a handler that unsubscribes (or subscribes) while running doesn't change this round.
  for (const handler of [...(listeners.get(event) ?? [])]) {
    ;(handler as (p: GameEventMap[K]) => void)(payload)
  }
}

/** Subscribes to a game event. Returns an unsubscribe function, handy as a React effect cleanup. */
export function onGameEvent<K extends keyof GameEventMap>(
  event: K,
  handler: (payload: GameEventMap[K]) => void,
): () => void {
  const set = listeners.get(event) ?? new Set<Handler>()
  listeners.set(event, set)
  set.add(handler as Handler)
  return () => {
    set.delete(handler as Handler)
  }
}
