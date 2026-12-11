import type { GameObjects } from 'phaser'
import {
  addAmbientBubbles,
  addHud,
  addPromptPanel,
  buildAtlas,
  HUD_COMBO_AT,
  KIT,
  mix,
  paintSea,
} from '@/games/shared/art'
import type { Hud } from '@/games/shared/art'
import { gameFont, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { cosmeticLook } from '@/lib/cosmetics'
import { fishSwimMs } from '@/games/shared/twists'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 80, width: 720, height: 110, depth: 6 }

const COLORS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]

type Fish = Choice & {
  /** Body, tail and eye. Flipped to face the swim direction; the label is not. */
  shape: GameObjects.Container
  body: GameObjects.Ellipse
}

/** Multiple-choice "fish catch": one fish per choice swims across; tap the right one. */
export class FishCatchScene extends QuestionScene<Fish> {
  static readonly KEY = 'FishCatchScene'

  protected readonly retryMessage = 'Catch it again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud

  constructor() {
    super(FishCatchScene.KEY)
  }

  create() {
    this.atlas = buildAtlas(this, 'fc-atlas', () => {})
    paintSea(this, 'fc-sea', {
      chrome: { prompt: PROMPT },
      top: 0x8fe3ee,
      bottom: 0x0b4f8a,
      rays: 1.3,
      floor: { y: 512, color: 0xf3e3b5 },
      scenery: true,
      seed: 3,
    })
    this.add.image(0, 0, 'fc-sea').setOrigin(0)
    if (!this.calm) addAmbientBubbles(this, this.atlas, 8)

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, 80, '', {
        fontFamily: gameFont(),
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)
      .setDepth(6)
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(170)

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  protected renderQuestion(question: PlayableQuestion): Fish[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    // 85px apart so fish never overlap and 4 choices clear the score line.
    return question.choices.map((choice, index) => this.createFish(choice, index, 215 + index * 85))
  }

  private createFish(label: string, index: number, y: number): Fish {
    const color = COLORS[index % COLORS.length]
    const fin = mix(color, 0x000000, 0.18)
    const body = this.add.ellipse(0, 0, 190, 80, color).setStrokeStyle(4, 0xffffff)
    const tail = this.add.triangle(-105, 0, 0, 0, 40, -34, 40, 34, fin)
    // Swept back along the top of the body.
    const dorsal = this.add.triangle(-5, -47, 50, 26, 0, 26, 10, 0, fin)
    // Light, scales and a gill, laid over whatever colour the body is (it turns red when wrong).
    const shade = this.add.image(0, 0, this.atlas, KIT.fishShade).setDisplaySize(190, 80)
    const eye = [
      this.add.circle(52, -12, 10, 0xffffff),
      this.add.circle(54, -12, 6, 0x062c55),
      this.add.circle(52, -14, 2, 0xffffff),
    ]
    const text = this.add
      .text(0, 2, label, {
        fontFamily: gameFont(),
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    // Between the tail and the eye; two lines when that reads bigger (fitLabel).
    // The eye is on the left or right (fish swim both ways): keep clear of it either side.
    fitLabel(text, { width: 88, height: 60 })
    const fromLeft = index % 2 === 0
    const shape = this.add.container(0, 0, [tail, dorsal, body, shade, ...eye])
    if (!fromLeft) shape.setScale(-1, 1) // face left
    // Start on screen (not off the edge) so every answer is tappable right away.
    const container = this.add.container(fromLeft ? 130 : WIDTH - 130, y, [
      shape,
      text,
      ...this.numberBadge(-78, -30, index),
    ])
    const fish: Fish = { index, container, shape, body }
    body.setInteractive({ useHandCursor: true })
    body.on('pointerdown', () => this.submit(fish))
    // Swim back and forth so a slow reader never loses the choice for long.
    this.tweens.add({
      targets: container,
      x: fromLeft ? WIDTH - 130 : 130,
      duration: fishSwimMs(5000 + index * 700, this.comboStreak),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onYoyo: () => shape.setScale(-shape.scaleX, 1),
      onRepeat: () => shape.setScale(-shape.scaleX, 1),
    })
    return fish
  }

  protected dim(chosen: Fish | null) {
    for (const f of this.choices) f.container.setAlpha(chosen && f !== chosen ? 0.5 : 1)
  }

  protected onCorrect(fish: Fish, result: AnswerResult, plan: EffectPlan) {
    const { container } = fish
    // A bubbles cosmetic only changes the burst's colors (game-design §12).
    const tints = cosmeticLook(this.options.cosmetics, 'fish-burst')?.tints as number[] | undefined
    if (tints && plan.particles) plan = { ...plan, particles: { ...plan.particles, tints } }
    this.tweens.killTweensOf(container)
    fish.body.setStrokeStyle(10, 0x2ecc71)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: 78, y: -30 },
      popup: this.scoreLabel(result),
      popupAt: { x: container.x, y: container.y - 60 },
    })
    // Caught: after the squash the fish is reeled up and away (not with reduced motion).
    if (this.calm) return
    this.tweens.add({
      targets: container,
      y: -80,
      duration: 450,
      delay: plan.totalMs - 300,
      ease: 'Quad.easeIn',
    })
  }

  protected onWrong(fish: Fish, plan: EffectPlan) {
    const { container } = fish
    // Stop swimming so the wobble reads.
    this.tweens.killTweensOf(container)
    fish.body.setFillStyle(0xe5484d)
    // The rest of the school darts away for a moment, then swims on.
    if (!this.calm) {
      for (const other of this.choices) {
        if (other === fish) continue
        this.tweens.add({
          targets: other.container,
          y: other.container.y + (other.index < fish.index ? -26 : 26),
          duration: 160,
          yoyo: true,
          hold: 220,
          ease: 'Quad.easeOut',
        })
      }
    }
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: 78, y: -30 },
    })
  }

  protected revealCorrect(fish: Fish, plan: EffectPlan) {
    const { container } = fish
    this.tweens.killTweensOf(container)
    fish.body.setStrokeStyle(10, 0x2ecc71)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: 78, y: -30 },
    })
  }

  protected updateHud() {
    this.hud.setProgress(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}`,
    )
    this.hud.setScore(`Score: ${this.score}`)
  }

  protected showFinish(total: number) {
    this.promptText.setText(this.score / total >= 0.8 ? 'Great job!' : 'Nice try!')
    this.hud.setProgress('All done!')
    // The score, stars, and buttons are on the end screen (React, game-design §7).
  }
}
