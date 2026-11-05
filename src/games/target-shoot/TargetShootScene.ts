import { Geom } from 'phaser'
import type { GameObjects, Input } from 'phaser'
import {
  GAME_FONT as FONT,
  GAME_HEIGHT as HEIGHT,
  GAME_WIDTH as WIDTH,
} from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

const TARGET_Y = 330
const TARGET_RADIUS = 68

const COLOR = {
  navy: 0x062c55,
  teal: 0x1fb5c9,
  coral: 0xff7f6e,
  white: 0xffffff,
  sand: 0xf3d9a4,
  sandDark: 0xe8c88a,
  right: 0x2ecc71,
  wrong: 0xe5484d,
}

type Target = Choice & { ring: GameObjects.Arc }

/** Multiple-choice "target shoot": one question at a time, one target per choice. */
export class TargetShootScene extends QuestionScene<Target> {
  static readonly KEY = 'TargetShootScene'

  protected readonly retryMessage = 'Tap your answer again.'
  private promptText!: GameObjects.Text
  private progressText!: GameObjects.Text
  private scoreText!: GameObjects.Text
  private crosshair!: GameObjects.Container

  constructor() {
    super(TargetShootScene.KEY)
  }

  create() {
    this.drawBackground()

    this.add
      .rectangle(WIDTH / 2, 96, 720, 128, COLOR.white)
      .setRounded(28)
      .setStrokeStyle(5, COLOR.teal)
      .setDepth(6)
    this.promptText = this.add
      .text(WIDTH / 2, 96, '', {
        fontFamily: FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)
      .setDepth(6)

    const hudStyle = { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#062c55' }
    this.progressText = this.add.text(32, HEIGHT - 38, '', hudStyle).setOrigin(0, 0.5)
    this.scoreText = this.add.text(WIDTH - 32, HEIGHT - 38, '', hudStyle).setOrigin(1, 0.5)
    this.createNotice(196)

    this.createCrosshair()
    this.input.on('pointerdown', (pointer: Input.Pointer) =>
      this.shotRipple(pointer.worldX, pointer.worldY),
    )

    this.start()
  }

  private drawBackground() {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x3cb4d8, 0x3cb4d8, 0x0b4f8a, 0x0b4f8a, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)
    bg.fillStyle(COLOR.sandDark).fillEllipse(WIDTH / 2, HEIGHT + 30, WIDTH * 1.5, 190)
    bg.fillStyle(COLOR.sand).fillEllipse(WIDTH / 2, HEIGHT + 50, WIDTH * 1.4, 170)

    // Ambient bubbles drifting up (none with reduced motion).
    if (this.calm) return
    for (let i = 0; i < 12; i++) {
      const bubble = this.add
        .circle((i * 71 + 30) % WIDTH, HEIGHT - 60, 4 + (i % 4) * 2, COLOR.white, 0.25)
        .setStrokeStyle(2, COLOR.white, 0.6)
      this.tweens.add({
        targets: bubble,
        y: -20,
        x: bubble.x + (i % 2 ? 20 : -20),
        duration: 7000 + (i % 5) * 1200,
        delay: i * 600,
        repeat: -1,
      })
    }
  }

  private createCrosshair() {
    const ring = this.add.circle(0, 0, 20).setStrokeStyle(4, COLOR.white)
    const lines = this.add.graphics().lineStyle(4, COLOR.white)
    lines
      .lineBetween(-30, 0, -10, 0)
      .lineBetween(10, 0, 30, 0)
      .lineBetween(0, -30, 0, -10)
      .lineBetween(0, 10, 0, 30)
    const dot = this.add.circle(0, 0, 3, COLOR.coral)
    this.crosshair = this.add.container(-100, -100, [ring, lines, dot]).setDepth(10)

    this.input.setDefaultCursor('none')
    this.input.on('pointermove', (pointer: Input.Pointer) => {
      this.crosshair.setPosition(pointer.worldX, pointer.worldY)
    })
  }

  private shotRipple(x: number, y: number) {
    if (this.calm) return
    const ripple = this.add.circle(x, y, 10).setStrokeStyle(4, COLOR.white).setDepth(9)
    this.tweens.add({
      targets: ripple,
      scale: 3,
      alpha: 0,
      duration: 300,
      onComplete: () => ripple.destroy(),
    })
  }

  protected renderQuestion(question: PlayableQuestion): Target[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    const count = question.choices.length
    return question.choices.map((choice, index) => {
      const x = (WIDTH * (index + 1)) / (count + 1)
      return this.createTarget(x, TARGET_Y, choice, index)
    })
  }

  private createTarget(x: number, y: number, label: string, index: number): Target {
    const r = TARGET_RADIUS
    const ring = this.add.circle(0, 0, r, COLOR.coral).setStrokeStyle(5, COLOR.white)
    const rings = [
      this.add.circle(0, 0, r * 0.82, COLOR.white),
      this.add.circle(0, 0, r * 0.66, COLOR.coral),
      this.add.circle(0, 0, r * 0.5, COLOR.white),
    ]
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    const maxTextWidth = r * 0.95
    if (text.width > maxTextWidth) text.setScale(maxTextWidth / text.width)

    const container = this.add
      .container(x, y, [ring, ...rings, text, ...this.numberBadge(-r * 0.75, -r * 0.75, index)])
      .setScale(0)
    const target: Target = { index, container, ring }

    // Shapes use a top-left local origin, so the hit circle is centred at (r, r).
    ring.setInteractive(new Geom.Circle(r, r, r), Geom.Circle.Contains)
    ring.on('pointerover', () => !this.locked && container.setScale(1.08))
    ring.on('pointerout', () => !this.locked && container.setScale(1))
    ring.on('pointerdown', () => this.submit(target))

    this.tweens.add({
      targets: container,
      scale: 1,
      duration: this.calm ? 150 : 350,
      delay: index * 90,
      ease: 'Back.easeOut',
    })
    if (this.calm) return target
    this.tweens.add({
      targets: container,
      y: y - 18,
      duration: 1100 + index * 140,
      delay: index * 120,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    return target
  }

  protected dim(chosen: Target | null) {
    for (const t of this.choices) t.container.setAlpha(chosen && t !== chosen ? 0.5 : 1)
  }

  protected onCorrect(target: Target, result: AnswerResult, plan: EffectPlan) {
    const { container } = target
    this.tweens.killTweensOf(container)
    target.ring.setStrokeStyle(10, COLOR.right)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: TARGET_RADIUS * 0.75, y: -TARGET_RADIUS * 0.75 },
      popup: this.scoreLabel(result),
      popupAt: { x: container.x, y: container.y - 90 },
    })
  }

  protected onWrong(target: Target, plan: EffectPlan) {
    const { container } = target
    target.ring.setFillStyle(COLOR.wrong)
    this.tweens.killTweensOf(container)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: TARGET_RADIUS * 0.75, y: -TARGET_RADIUS * 0.75 },
    })
  }

  protected revealCorrect(target: Target, plan: EffectPlan) {
    const { container } = target
    target.ring.setStrokeStyle(10, COLOR.right)
    this.tweens.killTweensOf(container)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: TARGET_RADIUS * 0.75, y: -TARGET_RADIUS * 0.75 },
    })
  }

  protected updateHud() {
    this.progressText.setText(`Question ${this.current + 1} of ${this.questions.length}`)
    this.scoreText.setText(`Score: ${this.score}`)
  }

  protected showFinish(total: number) {
    const great = this.score / total >= 0.8
    this.promptText.setText(great ? 'Great job!' : 'Nice try!')
    this.progressText.setText('All done!')

    const panel = this.add.container(WIDTH / 2, TARGET_Y, [
      this.add.rectangle(0, 0, 460, 200, COLOR.white).setRounded(32).setStrokeStyle(5, COLOR.teal),
      this.add
        .text(0, -30, `You got ${this.score} of ${total}!`, {
          fontFamily: FONT,
          fontSize: '42px',
          fontStyle: 'bold',
          color: '#062c55',
        })
        .setOrigin(0.5),
      this.add
        .text(0, 40, '⭐'.repeat(Math.max(1, Math.round((this.score / total) * 3))), {
          fontSize: '44px',
        })
        .setOrigin(0.5),
    ])
    panel.setScale(0)
    this.tweens.add({
      targets: panel,
      scale: 1,
      duration: this.calm ? 150 : 450,
      ease: 'Back.easeOut',
    })

    this.input.setDefaultCursor('default')
    this.crosshair.setVisible(false)
  }
}
