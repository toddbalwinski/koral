import type { GameObjects } from 'phaser'
import {
  addAmbientBubbles,
  addHud,
  addPromptPanel,
  buildAtlas,
  drawCoral,
  drawRock,
  HUD_COMBO_AT,
  KIT,
  mix,
  paint,
  paintSea,
  rgba,
  softShadow,
} from '@/games/shared/art'
import type { Ctx, Hud } from '@/games/shared/art'
import { gameFont, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'
import { START_X, towerSlots, urchinColor, urchinDrift } from '@/games/reef-defense/defense'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 80, width: 720, height: 110, depth: 6 }
/** The lane the urchins drift along, and the towers' centre line. */
const LANE_Y = 250
const TOWER_Y = 412
const FLOOR_Y = 512
const COLOR = { right: 0x2ecc71, wrong: 0xe5484d, plaque: 0xffffff, ink: '#062c55' }

type Tower = Choice & {
  plaque: GameObjects.Rectangle
  text: GameObjects.Text
}

/** Draws the urchin's body in light grey, so `setTint` gives each wave its colour. */
function drawUrchin(ctx: Ctx) {
  const c = 48
  ctx.save()
  ctx.translate(c, c)
  ctx.fillStyle = rgba(0xe8e8f0)
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2
    ctx.beginPath()
    ctx.moveTo(Math.cos(a - 0.16) * 24, Math.sin(a - 0.16) * 24)
    ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46)
    ctx.lineTo(Math.cos(a + 0.16) * 24, Math.sin(a + 0.16) * 24)
    ctx.fill()
  }
  const body = ctx.createRadialGradient(-8, -10, 4, 0, 0, 30)
  body.addColorStop(0, rgba(0xffffff))
  body.addColorStop(1, rgba(0xb8b8c8))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(0, 0, 28, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** A coral tower: a rounded column with polyps on top, lit from the left. */
function drawTower(ctx: Ctx) {
  const coral = 0xff8f6e
  ctx.save()
  softShadow(ctx, 8, 3, 5)
  const body = ctx.createLinearGradient(20, 0, 90, 0)
  body.addColorStop(0, rgba(mix(coral, 0xffffff, 0.25)))
  body.addColorStop(1, rgba(mix(coral, 0x000000, 0.25)))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.roundRect(25, 30, 60, 116, 18)
  ctx.fill()
  ctx.fillStyle = rgba(mix(coral, 0xffffff, 0.55))
  for (const [x, y, r] of [
    [36, 30, 13],
    [56, 20, 15],
    [76, 30, 13],
  ]) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Reef Defense: spiky urchins drift toward the reef, one per question. Each coral tower carries an
 * answer; tap (or press the number of) the right one to fire a bubble that pops the urchin.
 */
export class ReefDefenseScene extends QuestionScene<Tower> {
  static readonly KEY = 'ReefDefenseScene'

  protected readonly retryMessage = 'Tap your tower again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud
  private urchin: GameObjects.Container | null = null
  private bolt!: GameObjects.Image

  constructor() {
    super(ReefDefenseScene.KEY)
  }

  create() {
    this.atlas = buildAtlas(this, 'rd-atlas', (add) => {
      add('urchin', 96, 96, drawUrchin)
      add('tower', 110, 150, drawTower)
    })
    paintSea(this, 'rd-sea', {
      chrome: { prompt: PROMPT },
      top: 0x7fd6e6,
      bottom: 0x0a4a80,
      rays: 1.1,
      floor: { y: FLOOR_Y, color: 0xf0dfb0 },
      scenery: false,
      seed: 11,
    })
    this.add.image(0, 0, 'rd-sea').setOrigin(0)
    // The reef the towers guard, on the left (one small texture, painted once).
    paint(this, 'rd-reef', 170, 380, (ctx) => {
      drawRock(ctx, 70, 380, 150, 120)
      drawCoral(ctx, 40, 300, 170, 0xff7f6e)
      drawCoral(ctx, 100, 320, 150, 0xffc94d)
      drawCoral(ctx, 70, 380, 200, 0x8f7bff)
    })
    this.add
      .image(0, FLOOR_Y + 10, 'rd-reef')
      .setOrigin(0, 1)
      .setDepth(1)
    if (!this.calm) addAmbientBubbles(this, this.atlas, 6)

    this.bolt = this.add.image(0, 0, this.atlas, KIT.bubble).setDepth(3).setVisible(false)
    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, 80, '', {
        fontFamily: gameFont(),
        fontSize: '40px',
        fontStyle: 'bold',
        color: COLOR.ink,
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

  protected renderQuestion(question: PlayableQuestion): Tower[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    this.spawnUrchin()
    const slots = towerSlots(question.choices.length)
    return question.choices.map((label, index) => this.createTower(label, index, slots[index]))
  }

  /** A new urchin at the far end of the lane; it waits until the question's clock starts. */
  private spawnUrchin() {
    if (this.urchin) {
      this.tweens.killTweensOf(this.urchin)
      this.urchin.destroy()
    }
    const body = this.add.image(0, 0, this.atlas, 'urchin').setTint(urchinColor(this.answered))
    const eyes = [-10, 10].flatMap((dx) => [
      this.add.circle(dx, -4, 7, 0xffffff),
      this.add.circle(dx + 1, -3, 4, 0x062c55),
    ])
    this.urchin = this.add.container(START_X, LANE_Y, [body, ...eyes]).setDepth(2)
    if (!this.calm) {
      this.tweens.add({
        targets: body,
        angle: 360,
        duration: 9000,
        repeat: -1,
      })
    }
  }

  // The urchin starts drifting when the answers unlock (after "Ready?" on the first question).
  protected startClock() {
    super.startClock()
    if (!this.urchin || this.calm) return
    const { toX, durationMs } = urchinDrift(this.options.timeLimitSeconds)
    this.tweens.add({ targets: this.urchin, x: toX, duration: durationMs, ease: 'Linear' })
  }

  private createTower(label: string, index: number, x: number): Tower {
    const tower = this.add.image(0, -18, this.atlas, 'tower')
    const plaque = this.add
      .rectangle(0, 62, 136, 56, COLOR.plaque)
      .setRounded(16)
      .setStrokeStyle(4, 0x1fb5c9)
    const text = this.add
      .text(0, 63, label, {
        fontFamily: gameFont(),
        fontSize: '28px',
        fontStyle: 'bold',
        color: COLOR.ink,
      })
      .setOrigin(0.5)
    if (text.width > 120) text.setScale(120 / text.width)
    const container = this.add.container(x, TOWER_Y, [
      tower,
      plaque,
      text,
      ...this.numberBadge(-56, 38, index),
    ])
    container.setDepth(2)
    const choice: Tower = { index, container, plaque, text }
    for (const target of [tower, plaque]) {
      target.setInteractive({ useHandCursor: true })
      target.on('pointerdown', () => this.submit(choice))
    }
    return choice
  }

  protected dim(chosen: Tower | null) {
    for (const t of this.choices) t.container.setAlpha(chosen && t !== chosen ? 0.5 : 1)
  }

  /** Fires a bubble from the tower toward the urchin; `hit` pops it, otherwise it fizzles halfway. */
  private fire(tower: Tower, hit: boolean, delay = 0) {
    const urchin = this.urchin
    if (!urchin) return
    this.tweens.killTweensOf(urchin)
    const pop = () => {
      if (!hit) return
      if (this.calm) {
        urchin.setVisible(false)
        return
      }
      this.tweens.add({
        targets: urchin,
        scale: 1.5,
        alpha: 0,
        duration: 260,
        ease: 'Quad.easeOut',
      })
    }
    if (this.calm) return pop()
    const from = { x: tower.container.x, y: TOWER_Y - 90 }
    const to = hit
      ? { x: urchin.x, y: urchin.y }
      : { x: (from.x + urchin.x) / 2, y: (from.y + urchin.y) / 2 }
    this.tweens.killTweensOf(this.bolt)
    this.bolt.setPosition(from.x, from.y).setScale(0.8).setAlpha(1).setVisible(true)
    this.tweens.add({
      targets: this.bolt,
      ...to,
      alpha: hit ? 1 : 0,
      delay,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.bolt.setVisible(false)
        pop()
      },
    })
  }

  protected onCorrect(tower: Tower, result: AnswerResult, plan: EffectPlan) {
    tower.plaque.setStrokeStyle(8, COLOR.right)
    this.fire(tower, true)
    const at = this.urchin ?? tower.container
    this.juice.play(plan, {
      x: at.x,
      y: at.y,
      target: tower.container,
      badgeIn: tower.container,
      badgeAt: { x: 56, y: 38 },
      popup: this.scoreLabel(result),
      popupAt: { x: at.x, y: at.y - 60 },
    })
  }

  protected onWrong(tower: Tower, plan: EffectPlan) {
    tower.plaque.setFillStyle(COLOR.wrong)
    tower.text.setColor('#ffffff')
    this.fire(tower, false)
    this.juice.play(plan, {
      x: tower.container.x,
      y: tower.container.y,
      target: tower.container,
      badgeIn: tower.container,
      badgeAt: { x: 56, y: 38 },
    })
  }

  protected revealCorrect(tower: Tower, plan: EffectPlan) {
    tower.plaque.setStrokeStyle(8, COLOR.right)
    this.juice.play(plan, {
      x: tower.container.x,
      y: tower.container.y,
      target: tower.container,
      badgeIn: tower.container,
      badgeAt: { x: 56, y: 38 },
    })
  }

  protected updateHud() {
    this.hud.setProgress(
      `Wave ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}`,
    )
    this.hud.setScore(`Popped: ${this.score}`)
  }

  protected showFinish(total: number) {
    this.urchin?.setVisible(false)
    this.promptText.setText(this.score / total >= 0.8 ? 'Reef saved!' : 'Nice try!')
    this.hud.setProgress('All waves done!')
  }
}
