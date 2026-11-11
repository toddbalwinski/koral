import { Events } from 'phaser'
import type { Scene } from 'phaser'
import type { WorldLive } from '@/games/reef-world/types'
import type { AnswerResult, AnswerSubmission, GameResult, ScoreUpdate } from '@/lib/types'

// Used to emit events between React components and Phaser scenes
// (the pattern from the official Phaser React template).
export const EventBus = new Events.EventEmitter()

export type GameEventMap = {
  'current-scene-ready': Scene
  /** Game → React: a new question is on screen (for read-aloud). Choices in the order shown. */
  'question-shown': { prompt: string; choices: string[] }
  /** Game → React: the player picked an answer. React grades it and replies with one of the next two. */
  answer: AnswerSubmission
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
}

export function emitGameEvent<K extends keyof GameEventMap>(
  event: K,
  payload: GameEventMap[K],
): void {
  EventBus.emit(event, payload)
}

/** Subscribes to a game event. Returns an unsubscribe function, handy as a React effect cleanup. */
export function onGameEvent<K extends keyof GameEventMap>(
  event: K,
  handler: (payload: GameEventMap[K]) => void,
): () => void {
  EventBus.on(event, handler)
  return () => {
    EventBus.off(event, handler)
  }
}
