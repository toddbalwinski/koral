import { BlendModes } from 'phaser'
import type { GameObjects, Input } from 'phaser'
import { approach, clampToWater, slotsFor } from '@/games/angler-light/angler'
import {
  addHud,
  addPromptPanel,
  buildAtlas,
  HUD_COMBO_AT,
  KIT,
  mix,
  paintSea,
  rgba,
  softShadow,
  noShadow,
} from '@/games/shared/art'
import type { AddFrame, Hud } from '@/games/shared/art'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 80, width: 720, height: 110, depth: 6 }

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

/** Atlas frame: the angler, drawn with its body's middle at ANGLER_ORIGIN. */
const ANGLER = 'al-angler'
const ANGLER_W = 160
const ANGLER_H = 130
const ANGLER_ORIGIN = { x: 84 / ANGLER_W, y: 76 / ANGLER_H }

/** The angler: a round shaded body, a toothy grin, a glinting eye and the stalk of its lure. */
function addAnglerFrame(add: AddFrame) {
  add(ANGLER, ANGLER_W, ANGLER_H, (ctx) => {
    const cx = 84
    const cy = 76
    // Stalk up to where the lure hangs (the lure itself is a separate, glowing object).
    ctx.strokeStyle = rgba(0x4a5d8c)
    ctx.lineWidth = 4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(cx + 10, cy - 30)
    ctx.quadraticCurveTo(cx + 26, cy - 72, cx + 52, cy - 62)
    ctx.stroke()
    softShadow(ctx, 10, 0, 6)
    // Tail.
    ctx.fillStyle = rgba(0x34446b)
    ctx.beginPath()
    ctx.moveTo(cx - 40, cy)
    ctx.lineTo(cx - 76, cy - 26)
    ctx.quadraticCurveTo(cx - 66, cy, cx - 76, cy + 26)
    ctx.closePath()
    ctx.fill()
    // Body, lit from above by its own lure.
    const body = ctx.createRadialGradient(cx + 10, cy - 20, 6, cx, cy, 52)
    body.addColorStop(0, rgba(0x6d82b5))
    body.addColorStop(0.6, rgba(0x3d4f7a))
    body.addColorStop(1, rgba(0x232f4f))
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.ellipse(cx, cy, 50, 37, 0, 0, Math.PI * 2)
    ctx.fill()
    noShadow(ctx)
    // Spots, a fin, the grin and the eye.
    ctx.fillStyle = 'rgba(160,190,255,0.18)'
    for (const [x, y, r] of [
      [-20, -14, 5],
      [-30, 6, 4],
      [-8, 16, 3],
    ]) {
      ctx.beginPath()
      ctx.arc(cx + x, cy + y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = rgba(0x2b3a60)
    ctx.beginPath()
    ctx.moveTo(cx - 6, cy + 8)
    ctx.quadraticCurveTo(cx - 26, cy + 30, cx - 4, cy + 26)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = rgba(0x150c24)
    ctx.beginPath()
    ctx.moveTo(cx + 4, cy + 12)
    ctx.quadraticCurveTo(cx + 28, cy + 26, cx + 48, cy + 8)
    ctx.quadraticCurveTo(cx + 30, cy + 16, cx + 4, cy + 12)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    for (const dx of [12, 22, 32, 41]) {
      ctx.beginPath()
      ctx.moveTo(dx + cx - 4, cy + 13 + (dx - 4) / 6)
      ctx.lineTo(dx + cx + 4, cy + 13 + (dx - 4) / 6)
      ctx.lineTo(dx + cx, cy + 21 + (dx - 4) / 8)
      ctx.closePath()
      ctx.fill()
    }
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx + 22, cy - 12, 10, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = rgba(0x020c1d)
    ctx.beginPath()
    ctx.arc(cx + 25, cy - 12, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(cx + 23, cy - 14, 1.8, 0, Math.PI * 2)
    ctx.fill()
  })
}

/**
 * Multiple-choice "angler light": in the deep, dark sea the answers are sleepy fish. Steer the angler
 * (drag, arrow keys) and its lure lights up the fish nearby; tap a fish, or press Space when one is
 * lit, to answer. Every fish stays fully readable; the light guides rather than hides.
 */
export class AnglerLightScene extends QuestionScene<Fish> {
  static readonly KEY = 'AnglerLightScene'

  protected readonly retryMessage = 'Pick it again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud
  private angler!: GameObjects.Container
  private glow!: GameObjects.Image
  private target = { x: WIDTH / 2, y: HEIGHT / 2 + 60 }
  private seed = 0

  constructor() {
    super(AnglerLightScene.KEY)
  }

  create() {
    this.atlas = buildAtlas(this, 'al-atlas', addAnglerFrame)
    paintSea(this, 'al-sea', {
      chrome: { prompt: PROMPT },
      top: 0x0b3a63,
      bottom: 0x01060f,
      rays: 0.35,
      floor: null,
      scenery: false,
      snow: true,
      seed: 6,
    })
    this.add.image(0, 0, 'al-sea').setOrigin(0)

    // The lure's light: a soft warm pool, added to what's under it.
    this.glow = this.add
      .image(0, 0, this.atlas, KIT.glow)
      .setDisplaySize(LIGHT_R * 2.4, LIGHT_R * 2.4)
      .setBlendMode(BlendModes.ADD)
      .setAlpha(0.8)
      .setDepth(1)
    this.angler = this.createAngler()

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
    this.setUpInput()

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  /** The angler (art.ts frame) and its lure, which glows and pulses gently. */
  private createAngler(): GameObjects.Container {
    const body = this.add
      .image(0, 0, this.atlas, ANGLER)
      .setOrigin(ANGLER_ORIGIN.x, ANGLER_ORIGIN.y)
    const halo = this.add.image(52, -54, this.atlas, KIT.glow).setDisplaySize(56, 56)
    const lure = this.add.circle(52, -54, 9, 0xfff2b0, 1)
    if (!this.calm) {
      this.tweens.add({
        targets: halo,
        alpha: 0.55,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
    return this.add.container(this.target.x, this.target.y, [body, halo, lure]).setDepth(3)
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
    const fin = mix(color, 0x000000, 0.2)
    const body = this.add.ellipse(0, 0, 190, 96, color).setStrokeStyle(5, UNLIT_STROKE)
    const tail = this.add.triangle(-104, 0, 0, -30, 0, 30, 34, 0, fin)
    // Swept back along the top of the body (triangle points count from the shape's top left).
    const dorsal = this.add.triangle(-5, -55, 50, 26, 0, 26, 10, 0, fin)
    // Light, scales and a gill, laid over whatever colour the body is (it turns red when wrong).
    const shade = this.add.image(0, 0, this.atlas, KIT.fishShade).setDisplaySize(190, 96)
    const eye = [
      this.add.circle(64, -16, 10, 0xffffff),
      this.add.circle(66, -16, 6, 0x062c55),
      this.add.circle(64, -18, 2, 0xffffff),
    ]
    const text = this.add
      .text(0, 4, label, {
        fontFamily: gameFont(),
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
      })
      .setOrigin(0.5)
    // Clear of the eye on the right: a little left of centre.
    fitLabel(text, { width: 112, height: 66 })
    text.setX(-8)
    const container = this.add
      .container(at.x, at.y, [
        tail,
        dorsal,
        body,
        shade,
        ...eye,
        text,
        ...this.numberBadge(-66, -40, index),
      ])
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
