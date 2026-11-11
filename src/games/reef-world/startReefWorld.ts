import { AUTO, Game, Scale } from 'phaser'
import { ReefWorldScene } from '@/games/reef-world/ReefWorldScene'
import type { ReefWorldData } from '@/games/reef-world/ReefWorldScene'

export type { ReefWorldData }

/** Boots the reef world inside `parent` (fills it). Call `game.destroy(true)` to tear down. */
export function startReefWorld(parent: HTMLElement, data: ReefWorldData): Game {
  const game = new Game({
    type: AUTO,
    parent,
    backgroundColor: '#0b4f8a',
    scale: { mode: Scale.RESIZE, width: '100%', height: '100%' },
    scene: [],
  })
  // Same pre-boot rule as startGame: the key passed here must be the scene's own.
  game.scene.add(ReefWorldScene.KEY, ReefWorldScene, true, data)
  return game
}
