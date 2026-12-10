import type { GameObjects, Input } from 'phaser'
import { catches, columnX, sinkMs, stepColumn } from '@/games/pearl-drop/pearls'
import {
  addAmbientBubbles,
  addHud,
  addPromptPanel,
  buildAtlas,
  HUD_COMBO_AT,
  KIT,
  paintSea,
  rgba,
  softShadow,
} from '@/games/shared/art'
import type { AddFrame, Hud } from '@/games/shared/art'

import { gameFont, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 80, width: 720, height: 110, depth: 6 }

const RADIUS = 50
const RIMS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]
/** Pearls start just under the prompt and land on the clam's lip. */
const TOP = 205
const LAND_Y = 452
/** With reduced motion the pearls wait, still, halfway down. */
const STILL_Y = 330
const CLAM_Y = 510
const SWIPE_DISTANCE = 40
/** Atlas frames: the clam's two halves. */
const CLAM_BASE = 'pd-clam-base'
const CLAM_LID = 'pd-clam-lid'

/** The clam's shells, drawn once: ridged pink halves lit from above. */
function addClamFrames(add: AddFrame) {
  const shell = (key: string, w: number, h: number, light: number, dark: number) =>
    add(key, w, h, (ctx) => {
      const cx = w / 2
      const cy = h / 2
      softShadow(ctx, 6, 0, 4)
      const fill = ctx.createLinearGradient(0, 0, 0, h)
      fill.addColorStop(0, rgba(light))
      fill.addColorStop(1, rgba(dark))
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.ellipse(cx, cy, w / 2 - 6, h / 2 - 6, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowColor = 'rgba(0,0,0,0)'
      // Ridges fanning out from the hinge, and a bright rim.
      ctx.strokeStyle = 'rgba(160,60,90,0.35)'
      ctx.lineWidth = 3
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath()
        ctx.moveTo(cx + i * 4, cy - h / 2 + 8)
        ctx.quadraticCurveTo(cx + i * 16, cy, cx + i * 20, cy + h / 2 - 8)
        ctx.stroke()
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.ellipse(cx, cy, w / 2 - 7, h / 2 - 7, 0, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
    })
  shell(CLAM_BASE, 170, 66, 0xf9c9d6, 0xd77b98)
  shell(CLAM_LID, 170, 54, 0xffe0e8, 0xf0a3ba)
}

type Pearl = Choice & { column: number; ball: GameObjects.Arc }

/**
 * Multiple-choice "pearl drop": one pearl per answer sinks in its own column, each at its own speed.
 * Slide the clam under the right one and it's caught when it lands; ↑ (or tapping the clam) grabs
 * the pearl above at once. A pearl that lands beside the clam floats back up, so nothing is lost.
 */
export class PearlDropScene extends QuestionScene<Pearl> {
  static readonly KEY = 'PearlDropScene'

  protected readonly retryMessage = 'Catch it again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud
  private clam!: GameObjects.Container
  private clamLid!: GameObjects.Image
  private clamColumn = 0
  private clamMoving = false
  private columnCount = 4
  private dragging = false
  /** Pearls are only caught once the player has moved the clam this question (idle never answers). */
  private armed = false

  constructor() {
    super(PearlDropScene.KEY)
  }

  create() {
    this.atlas = buildAtlas(this, 'pd-atlas', addClamFrames)
    paintSea(this, 'pd-sea', {
      chrome: { prompt: PROMPT },
      top: 0x36c0cc,
      bottom: 0x073a5c,
      rays: 1,
      floor: { y: 520, color: 0xf3e3b5 },
      scenery: true,
      seed: 5,
    })
    this.add.image(0, 0, 'pd-sea').setOrigin(0)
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
    this.clam = this.createClam()
    this.createNotice(170)
    this.setUpInput()

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  /** The clam: a ridged bottom shell and a lid that snaps shut on a catch. */
  private createClam(): GameObjects.Container {
    const shadow = this.add.image(0, 40, this.atlas, KIT.shadow).setDisplaySize(170, 30)
    const base = this.add.image(0, 14, this.atlas, CLAM_BASE)
    // The lid turns about its hinge, a little below its middle.
    const lid = this.add
      .image(0, -22, this.atlas, CLAM_LID)
      .setOrigin(0.5, 33 / 54)
      .setAngle(-18)
    this.clamLid = lid
    const clam = this.add.container(columnX(0, 4, WIDTH), CLAM_Y, [shadow, lid, base]).setDepth(3)
    clam.setSize(170, 90).setInteractive({ useHandCursor: true })
    clam.on('pointerup', (pointer: Input.Pointer) => {
      // A tap (not the end of a drag or swipe) grabs the pearl above.
      if (Math.abs(pointer.upX - pointer.downX) < 12) this.grabNow()
    })
    return clam
  }

  private setUpInput() {
    const keyboard = this.input.keyboard
    if (keyboard) {
      keyboard.addCapture('LEFT,RIGHT,UP,SPACE')
      keyboard.on('keydown', (event: KeyboardEvent) => {
        if (event.repeat) return
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') this.moveClam(this.clamColumn - 1)
        if (event.code === 'ArrowRight' || event.code === 'KeyD') this.moveClam(this.clamColumn + 1)
        if (event.code === 'ArrowUp' || event.code === 'KeyW' || event.code === 'Space') {
          this.grabNow()
        }
      })
    }
    // Drag (or tap a column) to slide the clam; swipe up to grab.
    this.input.on('pointerdown', (pointer: Input.Pointer) => {
      this.dragging = pointer.y > TOP - 40
    })
    this.input.on('pointermove', (pointer: Input.Pointer) => {
      if (this.dragging && pointer.isDown) this.moveClam(this.columnAt(pointer.x))
    })
    this.input.on('pointerup', (pointer: Input.Pointer) => {
      const dy = pointer.upY - pointer.downY
      if (dy <= -SWIPE_DISTANCE && -dy > Math.abs(pointer.upX - pointer.downX)) this.grabNow()
      else if (this.dragging) this.moveClam(this.columnAt(pointer.upX))
      this.dragging = false
    })
  }

  private columnAt(x: number): number {
    return Math.max(0, Math.min(this.columnCount - 1, Math.floor((x / WIDTH) * this.columnCount)))
  }

  private moveClam(column: number) {
    const next = stepColumn(this.clamColumn, column - this.clamColumn, this.columnCount)
    if (next === this.clamColumn) return
    this.clamColumn = next
    this.clamMoving = true
    this.armed = true
    this.tweens.killTweensOf(this.clam)
    this.tweens.add({
      targets: this.clam,
      x: columnX(next, this.columnCount, WIDTH),
      duration: this.calm ? 1 : 160,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.clamMoving = false
      },
    })
  }

  /** ↑, a tap on the clam or a swipe up: catch the pearl above the clam now. */
  private grabNow() {
    const pearl = this.choices.find((p) => p.column === this.clamColumn)
    if (!pearl || this.clamMoving) return
    this.submit(pearl)
  }

  protected renderQuestion(question: PlayableQuestion): Pearl[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    this.columnCount = question.choices.length
    this.clamColumn = Math.min(this.clamColumn, this.columnCount - 1)
    this.tweens.killTweensOf(this.clam)
    this.clamMoving = false
    this.armed = false
    this.clam.setX(columnX(this.clamColumn, this.columnCount, WIDTH))
    this.clamLid.setAngle(-18)
    return question.choices.map((choice, index) => this.createPearl(choice, index))
  }

  private createPearl(label: string, index: number): Pearl {
    const ball = this.add
      .circle(0, 0, RADIUS, 0xfdf8ef, 1)
      .setStrokeStyle(7, RIMS[index % RIMS.length])
    const shine = this.add.image(0, 0, this.atlas, KIT.gloss).setDisplaySize(RADIUS * 2, RADIUS * 2)
    const text = this.add
      .text(0, 2, label, {
        fontFamily: gameFont(),
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
      })
      .setOrigin(0.5)
    // Inside the rim: wide through the middle, or narrower and taller (fitLabel picks).
    fitLabel(text, [
      { width: 88, height: 36 },
      { width: 74, height: 60 },
    ])
    const container = this.add
      .container(columnX(index, this.columnCount, WIDTH), this.calm ? STILL_Y : TOP, [
        ball,
        shine,
        text,
        ...this.numberBadge(-38, -38, index),
      ])
      .setDepth(2)
    const pearl: Pearl = { index, column: index, container, ball }
    if (!this.calm) this.sink(pearl)
    return pearl
  }

  /** Sinks a pearl to the clam's lip; caught if the clam rests below, otherwise it floats back up. */
  private sink(pearl: Pearl) {
    const { container } = pearl
    const fullMs = sinkMs(pearl.index, this.columnCount)
    const left = (LAND_Y - container.y) / (LAND_Y - TOP)
    this.tweens.add({
      targets: container,
      y: LAND_Y,
      duration: Math.max(200, fullMs * left),
      ease: 'Linear',
      onComplete: () => {
        if (!container.scene) return // the question moved on
        if (this.armed && catches(this.clamColumn, this.clamMoving, pearl.column))
          this.submit(pearl)
        // Not caught (or the answer was already given): float up and try again.
        if (this.choices.includes(pearl) && !this.isChosen(pearl)) this.floatUp(pearl)
      },
    })
  }

  private floatUp(pearl: Pearl) {
    this.tweens.add({
      targets: pearl.container,
      y: TOP,
      duration: 700,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (pearl.container.scene && !this.isChosen(pearl)) this.sink(pearl)
      },
    })
  }

  /** The pearl the player has just picked (everything freezes while it's graded). */
  private chosen: Pearl | null = null

  private isChosen(pearl: Pearl): boolean {
    return this.chosen === pearl
  }

  protected dim(chosen: Pearl | null) {
    this.chosen = chosen
    for (const p of this.choices) {
      p.container.setAlpha(chosen && p !== chosen ? 0.5 : 1)
      // Hold still while the answer is graded, so the feedback reads.
      if (chosen) this.tweens.killTweensOf(p.container)
    }
  }

  protected retry() {
    super.retry()
    this.chosen = null
    if (!this.calm) for (const p of this.choices) this.sink(p)
  }

  private play(pearl: Pearl, plan: EffectPlan, popup?: string) {
    const { container } = pearl
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: 38, y: -38 },
      popup,
      popupAt: popup ? { x: container.x, y: container.y - RADIUS - 12 } : undefined,
    })
  }

  protected onCorrect(pearl: Pearl, result: AnswerResult, plan: EffectPlan) {
    pearl.ball.setStrokeStyle(10, 0x2ecc71)
    this.play(pearl, plan, this.scoreLabel(result))
    if (this.calm) return
    // Caught: the pearl drops into the clam and the lid snaps shut.
    this.tweens.add({
      targets: pearl.container,
      x: this.clam.x,
      y: CLAM_Y - 10,
      scale: 0.5,
      duration: 260,
      delay: plan.totalMs - 300,
      ease: 'Quad.easeIn',
    })
    this.tweens.add({
      targets: this.clamLid,
      angle: 0,
      duration: 120,
      delay: plan.totalMs - 60,
      yoyo: true,
      hold: 200,
    })
  }

  protected onWrong(pearl: Pearl, plan: EffectPlan) {
    pearl.ball.setFillStyle(0xffd6d7, 1).setStrokeStyle(7, 0xe5484d)
    this.play(pearl, plan)
  }

  protected revealCorrect(pearl: Pearl, plan: EffectPlan) {
    pearl.ball.setStrokeStyle(10, 0x2ecc71)
    this.play(pearl, plan)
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
  }
}
