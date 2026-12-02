import type { GameObjects, Input } from 'phaser'
import { approach, clampToWater, slotsFor } from '@/games/angler-light/angler'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

const COLORS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]
/** How far the lure's glow reaches; a fish inside it lights up. */
const LIGHT_R = 150
/** Pixels per frame (at 60 fps) the angler swims; keys move it by a step. */
const SPEED = 7
const KEY_STEP = 90
const WATER = { left: 60, right: WIDTH - 60, top: 200, bottom: HEIGHT - 70 }
/** Unlit fish stay fully readable; the lit one gets a glowing outline and grows a little. */
const LIT_STROKE = 0xfff2b0
const UNLIT_STROKE = 0x6b7fa6

type Fish = Choice & { body: GameObjects.Ellipse }

/**
 * Multiple-choice "angler light": in the deep, dark sea the answers are sleepy fish. Steer the angler
 * (drag, arrow keys) and its lure lights up the fish nearby; tap a fish, or press Space when one is
 * lit, to answer. Every fish stays fully readable; the light guides rather than hides.
 */
export class AnglerLightScene extends QuestionScene<Fish> {
  static readonly KEY = 'AnglerLightScene'

  protected readonly retryMessage = 'Pick it again.'
  private promptText!: GameObjects.Text
  private hudText!: GameObjects.Text
  private angler!: GameObjects.Container
  private glow!: GameObjects.Arc
  private target = { x: WIDTH / 2, y: HEIGHT / 2 + 60 }
  private seed = 0

  constructor() {
    super(AnglerLightScene.KEY)
  }

  create() {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x0b3a63, 0x0b3a63, 0x020c1d, 0x020c1d, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)
    // A few still specks of marine snow; drawn once.
    bg.fillStyle(0xffffff, 0.18)
    for (const [x, y, r] of [
      [70, 240, 3],
      [210, 520, 2],
      [330, 330, 2],
      [560, 560, 3],
      [700, 300, 2],
      [760, 500, 3],
    ])
      bg.fillCircle(x, y, r)

    this.glow = this.add.circle(0, 0, LIGHT_R, 0xfff2b0, 0.16).setDepth(1)
    this.angler = this.createAngler()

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
        color: '#e6f8fb',
      })
      .setOrigin(0.5)
      .setDepth(6)
    this.createNotice(170)
    this.setUpInput()

    this.start()
  }

  protected juiceLayout() {
    return { depth: 4, comboAt: { x: WIDTH - 90, y: HEIGHT - 24 } }
  }

  /** The angler: a round dark body, a toothy grin and a stalk with a glowing lure. Drawn once. */
  private createAngler(): GameObjects.Container {
    const g = this.add.graphics()
    g.fillStyle(0x3d4f7a, 1).fillEllipse(0, 0, 96, 70)
    g.fillTriangle(-44, 0, -74, -24, -74, 24)
    g.fillStyle(0xffffff, 1).fillCircle(22, -12, 9)
    g.fillStyle(0x020c1d, 1).fillCircle(25, -12, 4)
    g.fillStyle(0xffffff, 1)
    for (const dx of [10, 22, 34]) g.fillTriangle(dx - 5, 14, dx + 5, 14, dx, 22)
    g.lineStyle(4, 0x3d4f7a, 1).beginPath()
    g.moveTo(10, -32).lineTo(30, -66).lineTo(52, -58).strokePath()
    const lure = this.add.circle(52, -54, 10, 0xfff2b0, 1)
    return this.add.container(this.target.x, this.target.y, [g, lure]).setDepth(3)
  }

  /** Where the light is: the lure, just above the angler's nose. */
  private lightAt(): { x: number; y: number } {
    return { x: this.angler.x + 52, y: this.angler.y - 54 }
  }

  private setUpInput() {
    const keyboard = this.input.keyboard
    if (keyboard) {
      keyboard.addCapture('LEFT,RIGHT,UP,DOWN,SPACE')
      keyboard.on('keydown', (event: KeyboardEvent) => {
        if (event.repeat) return
        const step = {
          ArrowLeft: [-1, 0],
          KeyA: [-1, 0],
          ArrowRight: [1, 0],
          KeyD: [1, 0],
          ArrowUp: [0, -1],
          KeyW: [0, -1],
          ArrowDown: [0, 1],
          KeyS: [0, 1],
        }[event.code]
        if (step)
          this.swimTo(this.target.x + step[0] * KEY_STEP, this.target.y + step[1] * KEY_STEP)
        if (event.code === 'Space' || event.code === 'Enter') {
          const lit = this.litFish()
          if (lit) this.submit(lit)
        }
      })
    }
    // Drag anywhere in the water to steer; taps on a fish answer (see createFish).
    this.input.on('pointermove', (pointer: Input.Pointer) => {
      if (pointer.isDown && pointer.y > WATER.top - 40) this.swimTo(pointer.x - 52, pointer.y + 54)
    })
  }

  private swimTo(x: number, y: number) {
    this.target = clampToWater(x, y, WATER)
  }

  /** The fish closest to the lure, if it's inside the light. */
  private litFish(): Fish | undefined {
    const light = this.lightAt()
    let best: Fish | undefined
    let bestD = LIGHT_R
    for (const f of this.choices) {
      const d = Math.hypot(f.container.x - light.x, f.container.y - light.y)
      if (d < bestD) [best, bestD] = [f, d]
    }
    return best
  }

  update(_time: number, delta: number) {
    const step = SPEED * (delta / (1000 / 60))
    const { angler } = this
    const x = approach(angler.x, this.target.x, step)
    if (x !== angler.x) angler.setScale(x < angler.x ? -1 : 1, 1)
    angler.setPosition(x, approach(angler.y, this.target.y, step))
    const light = this.lightAt()
    // Mirror the lure when the angler faces left.
    if (angler.scaleX < 0) light.x = angler.x - 52
    this.glow.setPosition(light.x, light.y)
    if (this.locked) return
    const lit = this.litFish()
    if (lit === this.lit) return
    this.lit = lit
    for (const f of this.choices) {
      f.body.setStrokeStyle(f === lit ? 8 : 5, f === lit ? LIT_STROKE : UNLIT_STROKE)
      f.container.setScale(f === lit ? 1.08 : 1)
    }
  }

  /** The fish in the light now (changes only redraw outlines). */
  private lit: Fish | undefined

  protected renderQuestion(question: PlayableQuestion): Fish[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    this.lit = undefined
    const slots = slotsFor(question.choices.length, this.seed++)
    return question.choices.map((choice, index) => this.createFish(choice, index, slots[index]))
  }

  private createFish(label: string, index: number, at: { x: number; y: number }): Fish {
    const color = COLORS[index % COLORS.length]
    const body = this.add.ellipse(0, 0, 190, 96, color).setStrokeStyle(5, UNLIT_STROKE)
    const tail = this.add.triangle(-104, 0, 0, -30, 0, 30, 34, 0, color)
    const eye = this.add.circle(64, -16, 7, 0x062c55)
    const text = this.add
      .text(0, 4, label, {
        fontFamily: gameFont(),
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
      })
      .setOrigin(0.5)
    if (text.width > 140) text.setScale(140 / text.width)
    const container = this.add
      .container(at.x, at.y, [tail, body, eye, text, ...this.numberBadge(-66, -40, index)])
      .setDepth(2)
    const fish: Fish = { index, container, body }
    body.setInteractive({ useHandCursor: true })
    body.on('pointerdown', () => {
      this.swimTo(at.x - 52, at.y + 54)
      this.submit(fish)
    })
    if (!this.calm) {
      // A slow, sleepy bob, so the fish stay easy to read and tap.
      this.tweens.add({
        targets: container,
        y: at.y + 10,
        duration: 1600 + index * 250,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
    return fish
  }

  protected dim(chosen: Fish | null) {
    for (const f of this.choices) f.container.setAlpha(chosen && f !== chosen ? 0.35 : 1)
  }

  private play(fish: Fish, plan: EffectPlan, popup?: string) {
    const { container } = fish
    this.tweens.killTweensOf(container)
    container.setAlpha(1).setScale(1)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: 66, y: -40 },
      popup,
      popupAt: popup ? { x: container.x, y: container.y - 70 } : undefined,
    })
  }

  protected onCorrect(fish: Fish, result: AnswerResult, plan: EffectPlan) {
    fish.body.setStrokeStyle(10, 0x2ecc71)
    this.play(fish, plan, this.scoreLabel(result))
  }

  protected onWrong(fish: Fish, plan: EffectPlan) {
    fish.body.setFillStyle(0xe5484d)
    this.play(fish, plan)
  }

  protected revealCorrect(fish: Fish, plan: EffectPlan) {
    fish.body.setStrokeStyle(10, 0x2ecc71)
    this.play(fish, plan)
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
