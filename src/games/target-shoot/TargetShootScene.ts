import { Geom } from 'phaser'
import type { GameObjects, Input } from 'phaser'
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
import { stageOf, TARGET_SWAY } from '@/games/shared/twists'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 96, width: 720, height: 128, depth: 6 }

const TARGET_Y = 330
const TARGET_RADIUS = 68

const COLOR = {
  navy: 0x062c55,
  teal: 0x1fb5c9,
  coral: 0xff7f6e,
  white: 0xffffff,
  sand: 0xf3d9a4,
  right: 0x2ecc71,
  wrong: 0xe5484d,
}

type Target = Choice & { ring: GameObjects.Arc }

/** Multiple-choice "target shoot": one question at a time, one target per choice. */
export class TargetShootScene extends QuestionScene<Target> {
  static readonly KEY = 'TargetShootScene'

  protected readonly retryMessage = 'Tap your answer again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud
  private crosshair!: GameObjects.Container

  constructor() {
    super(TargetShootScene.KEY)
  }

  create() {
    this.atlas = buildAtlas(this, 'ts-atlas', () => {})
    this.drawBackground()

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, 96, '', {
        fontFamily: gameFont(),
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)
      .setDepth(6)

    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(196)

    this.createCrosshair()
    this.input.on('pointerdown', (pointer: Input.Pointer) =>
      this.shotRipple(pointer.worldX, pointer.worldY),
    )

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  private drawBackground() {
    paintSea(this, 'ts-sea', {
      chrome: { prompt: PROMPT },
      top: 0x4cc3e0,
      bottom: 0x0b4f8a,
      rays: 1,
      floor: { y: 476, color: COLOR.sand },
      scenery: true,
      seed: 2,
    })
    this.add.image(0, 0, 'ts-sea').setOrigin(0)
    // Ambient bubbles drifting up (none with reduced motion).
    if (!this.calm) addAmbientBubbles(this, this.atlas, 10)
  }

  private createCrosshair() {
    // A crosshair cosmetic only changes its color (game-design §12).
    const color =
      (cosmeticLook(this.options.cosmetics, 'target-cursor')?.color as number) ?? COLOR.white
    const ring = this.add.circle(0, 0, 20).setStrokeStyle(4, color)
    const lines = this.add.graphics().lineStyle(4, color)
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
    // A target cosmetic only changes the ring colors (game-design §12).
    const look = cosmeticLook(this.options.cosmetics, 'target-rings')
    const outer = (look?.outer as number) ?? COLOR.coral
    const inner = (look?.inner as number) ?? COLOR.white
    // A darker lip under the face makes the target look raised; the gloss lights it.
    const lip = this.add.circle(0, 6, r, mix(outer, 0x000000, 0.35))
    const ring = this.add.circle(0, 0, r, outer).setStrokeStyle(4, COLOR.white)
    const rings = [
      this.add.circle(0, 0, r * 0.82, inner),
      this.add.circle(0, 0, r * 0.66, outer),
      this.add.circle(0, 0, r * 0.5, inner),
    ]
    const gloss = this.add.image(0, 0, this.atlas, KIT.gloss).setDisplaySize(r * 2, r * 2)
    const text = this.add
      .text(0, 0, label, {
        fontFamily: gameFont(),
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    const maxTextWidth = r * 0.95
    if (text.width > maxTextWidth) text.setScale(maxTextWidth / text.width)

    const container = this.add
      .container(x, y, [
        lip,
        ring,
        ...rings,
        gloss,
        text,
        ...this.numberBadge(-r * 0.75, -r * 0.75, index),
      ])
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
    // Later in the round the targets sway sideways too (§3.2).
    const sway = TARGET_SWAY[stageOf(this.current, this.questions.length)]
    if (sway) {
      this.tweens.add({
        targets: container,
        x: x + (index % 2 === 0 ? sway : -sway),
        duration: 1600 + index * 200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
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
    this.hud.setProgress(`Question ${this.current + 1} of ${this.questions.length}`)
    this.hud.setScore(`Score: ${this.score}`)
  }

  protected showFinish(total: number) {
    const great = this.score / total >= 0.8
    this.promptText.setText(great ? 'Great job!' : 'Nice try!')
    this.hud.setProgress('All done!')

    // The score, stars, and buttons are on the end screen (React, game-design §7).
    this.input.setDefaultCursor('default')
    this.crosshair.setVisible(false)
  }
}
