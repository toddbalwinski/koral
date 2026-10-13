import { Events } from 'phaser'
import type { Scene } from 'phaser'
import type { GameResult, ScoreUpdate } from '@/lib/types'

// Used to emit events between React components and Phaser scenes
// (the pattern from the official Phaser React template).
export const EventBus = new Events.EventEmitter()

export type GameEventMap = {
  'current-scene-ready': Scene
  'score-changed': ScoreUpdate
  'game-complete': GameResult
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
