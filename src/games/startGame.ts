import { AUTO, Game, Scale } from 'phaser'
import type { Scene } from 'phaser'
import { BoatRaceScene } from '@/games/boat-race/BoatRaceScene'
import { FishCatchScene } from '@/games/fish-catch/FishCatchScene'
<<<<<<< HEAD
import { ReefRunnerScene } from '@/games/reef-runner/ReefRunnerScene'
=======
import { GAME_HEIGHT, GAME_WIDTH } from '@/games/shared/constants'
>>>>>>> origin/main
import { TargetShootScene } from '@/games/target-shoot/TargetShootScene'
import type { GameOptions, GameTemplateId, PlayableQuestionSet } from '@/lib/types'

type SceneClass = { readonly KEY: string; new (): Scene }

const SCENES: Record<GameTemplateId, SceneClass> = {
  'target-shoot': TargetShootScene,
  'fish-catch': FishCatchScene,
<<<<<<< HEAD
  'reef-runner': ReefRunnerScene,
=======
  'boat-race': BoatRaceScene,
>>>>>>> origin/main
}

/** Boots a Phaser game for `template` inside `parent`. Call `game.destroy(true)` to tear down. */
export function startGame(
  template: GameTemplateId,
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
