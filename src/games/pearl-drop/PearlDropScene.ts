import type { GameObjects, Input } from 'phaser'
import { catches, columnX, sinkMs, stepColumn } from '@/games/pearl-drop/pearls'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

const RADIUS = 50
const RIMS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]
/** Pearls start just under the prompt and land on the clam's lip. */
const TOP = 205
const LAND_Y = 452
/** With reduced motion the pearls wait, still, halfway down. */
const STILL_Y = 330
const CLAM_Y = 510
const SWIPE_DISTANCE = 40

type Pearl = Choice & { column: number; ball: GameObjects.Arc }

/**
 * Multiple-choice "pearl drop": one pearl per answer sinks in its own column, each at its own speed.
 * Slide the clam under the right one and it's caught when it lands; ↑ (or tapping the clam) grabs
 * the pearl above at once. A pearl that lands beside the clam floats back up, so nothing is lost.
 */
export class PearlDropScene extends QuestionScene<Pearl> {
  static readonly KEY = 'PearlDropScene'

  protected readonly retryMessage = 'Catch it again.'
  private promptText!: GameObjects.Text
  private hudText!: GameObjects.Text
  private clam!: GameObjects.Container
  private clamLid!: GameObjects.Graphics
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
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x2bb3c0, 0x2bb3c0, 0x073a5c, 0x073a5c, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)
    // Sand, a few rocks and swaying-free kelp; drawn once.
    bg.fillStyle(0xf3e3b5, 1).fillEllipse(WIDTH / 2, HEIGHT + 30, WIDTH * 1.5, 200)
    bg.fillStyle(0x0f5a6e, 0.55)
    for (const [x, h] of [
      [30, 170],
      [62, 120],
      [770, 190],
      [738, 110],
    ]) {
      bg.fillRoundedRect(x - 7, HEIGHT - 60 - h, 14, h, 7)
    }
    bg.fillStyle(0xd9c594, 1)
      .fillEllipse(110, HEIGHT - 52, 70, 26)
      .fillEllipse(690, HEIGHT - 48, 56, 22)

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
      .text(WIDTH / 2, HEIGHT - 24, '', {
        fontFamily: gameFont(),
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
      .setDepth(6)
    this.clam = this.createClam()
    this.createNotice(170)
    this.setUpInput()

    this.start()
  }

  protected juiceLayout() {
    return { depth: 4, comboAt: { x: WIDTH - 90, y: HEIGHT - 24 } }
  }

  /** A clam drawn once: a ridged bottom shell and a lid that snaps shut on a catch. */
  private createClam(): GameObjects.Container {
    const base = this.add.graphics()
    base.fillStyle(0xf6b8c8, 1).fillEllipse(0, 14, 150, 52)
    base.lineStyle(3, 0xd77b98, 1)
    for (const dx of [-45, -22, 0, 22, 45]) base.lineBetween(dx * 0.5, -6, dx, 36)
    base.strokeEllipse(0, 14, 150, 52)
    const lid = this.add.graphics()
    lid.fillStyle(0xf9cdd8, 1).fillEllipse(0, -6, 150, 40)
    lid.lineStyle(3, 0xd77b98, 1).strokeEllipse(0, -6, 150, 40)
    lid.setPosition(0, -22).setAngle(-18)
    this.clamLid = lid
    const clam = this.add.container(columnX(0, 4, WIDTH), CLAM_Y, [lid, base]).setDepth(3)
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
    const shine = this.add.ellipse(-18, -22, 22, 12, 0xffffff, 1).setAngle(-35)
    const text = this.add
      .text(0, 2, label, {
        fontFamily: gameFont(),
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
      })
      .setOrigin(0.5)
    if (text.width > 82) text.setScale(82 / text.width)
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
    this.hudText.setText(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}  ·  Score: ${this.score}`,
    )
  }

  protected showFinish(total: number) {
    this.promptText.setText(this.score / total >= 0.8 ? 'Great job!' : 'Nice try!')
    this.hudText.setText('All done!')
  }
}
