import { AUTO, Game, Scale } from 'phaser'
import type { Scene } from 'phaser'
import { AnglerLightScene } from '@/games/angler-light/AnglerLightScene'
import { BubblePopScene } from '@/games/bubble-pop/BubblePopScene'
import { PearlDropScene } from '@/games/pearl-drop/PearlDropScene'
import { PufferLaunchScene } from '@/games/puffer-launch/PufferLaunchScene'
import { BoatRaceScene } from '@/games/boat-race/BoatRaceScene'
import { FishCatchScene } from '@/games/fish-catch/FishCatchScene'
import { ReefDefenseScene } from '@/games/reef-defense/ReefDefenseScene'
import { ReefRunnerScene } from '@/games/reef-runner/ReefRunnerScene'
import { GAME_HEIGHT, GAME_WIDTH } from '@/games/shared/constants'
import { TargetShootScene } from '@/games/target-shoot/TargetShootScene'
import type { GameOptions, ArcadeTemplateId, PlayableQuestionSet } from '@/lib/types'

type SceneClass = { readonly KEY: string; new (): Scene }

const SCENES: Record<ArcadeTemplateId, SceneClass> = {
  'target-shoot': TargetShootScene,
  'fish-catch': FishCatchScene,
  'boat-race': BoatRaceScene,
  'reef-runner': ReefRunnerScene,
  'bubble-pop': BubblePopScene,
  'pearl-drop': PearlDropScene,
  'angler-light': AnglerLightScene,
  'reef-defense': ReefDefenseScene,
  'puffer-launch': PufferLaunchScene,
}

/** Boots a Phaser game for `template` inside `parent`. Call `game.destroy(true)` to tear down. */
export function startGame(
  template: ArcadeTemplateId,
  parent: HTMLElement,
  questionSet: PlayableQuestionSet,
  options: GameOptions,
): Game {
  const game = new Game({
    type: AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#0b4f8a',
    scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
    scene: [],
  })
  // Scenes added before boot are queued and started once the game is ready. The key
  // must match the one the scene passes to super(): before boot, Phaser stores the
  // data under this key but looks it up under the scene's own key.
  const SceneClass = SCENES[template]
  game.scene.add(SceneClass.KEY, SceneClass, true, { questionSet, options })
  return game
}
