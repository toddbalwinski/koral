import type { GameObjects } from 'phaser'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { cosmeticLook } from '@/lib/cosmetics'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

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
  private promptText!: GameObjects.Text
  private hudText!: GameObjects.Text

  constructor() {
    super(FishCatchScene.KEY)
  }

  create() {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x7fdbe8, 0x7fdbe8, 0x0b4f8a, 0x0b4f8a, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)

    this.add
      .rectangle(WIDTH / 2, 80, 720, 110, 0xffffff)
      .setRounded(28)
      .setDepth(6)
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
    this.hudText = this.add
      .text(WIDTH / 2, HEIGHT - 28, '', {
        fontFamily: gameFont(),
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    this.createNotice(170)

    this.start()
  }

  // The HUD line is centred, so the combo badge sits at the bottom right.
  protected juiceLayout() {
    return { depth: 4, comboAt: { x: WIDTH - 90, y: HEIGHT - 28 } }
  }

  protected renderQuestion(question: PlayableQuestion): Fish[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    // 85px apart so fish never overlap and 4 choices clear the score line.
    return question.choices.map((choice, index) => this.createFish(choice, index, 215 + index * 85))
  }

  private createFish(label: string, index: number, y: number): Fish {
    const body = this.add
      .ellipse(0, 0, 190, 80, COLORS[index % COLORS.length])
      .setStrokeStyle(4, 0xffffff)
    const tail = this.add.triangle(-105, 0, 0, 0, 40, -34, 40, 34, COLORS[index % COLORS.length])
    const eye = this.add.circle(52, -12, 7, 0x062c55)
    const text = this.add
      .text(0, 2, label, {
        fontFamily: gameFont(),
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    if (text.width > 110) text.setScale(110 / text.width)
    const fromLeft = index % 2 === 0
    const shape = this.add.container(0, 0, [tail, body, eye])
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
      duration: 5000 + index * 700,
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
    this.hudText.setText(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}  ·  Score: ${this.score}`,
    )
  }

  protected showFinish(total: number) {
    this.promptText.setText(this.score / total >= 0.8 ? 'Great job!' : 'Nice try!')
    this.hudText.setText('All done!')
    // The score, stars, and buttons are on the end screen (React, game-design §7).
  }
}
