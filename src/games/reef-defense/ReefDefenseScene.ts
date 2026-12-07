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
import {
  autoSpot,
  hurtReef,
  MAX_LEVEL,
  PATH,
  PATH_LENGTH,
  PEARL_HEAL,
  pickTarget,
  pointAt,
  REEF_HEALTH,
  reefOutcome,
  SPOTS,
  towerStats,
  urchinColor,
  waveFor,
} from '@/games/reef-defense/defense'
import type { UrchinSpec } from '@/games/reef-defense/defense'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 70, width: 740, height: 96, depth: 6 }
const FLOOR_Y = 446
/** The answer shells along the sand, above the HUD bar. */
const SHELL_Y = 500
/** A pearl not spent by the time its wave sets off is spent automatically (keyboard players). */
const WAVE_DELAY_MS = 2000
/** The path texture covers just the path's box, not the whole screen. */
const PATH_BOX = { x: 80, y: 170, w: 720, h: 260 }
const COLOR = { right: 0x2ecc71, wrong: 0xe5484d, plaque: 0xffffff, ink: '#062c55' }

type Shell = Choice & { plaque: GameObjects.Rectangle; text: GameObjects.Text }

type Urchin = {
  id: number
  spec: UrchinSpec
  hp: number
  distance: number
  x: number
  y: number
  body: GameObjects.Container
  /** The spinning picture (the health bar above it stays level). */
  art: GameObjects.Image
  bar: GameObjects.Rectangle
}

type Tower = { level: number; art: GameObjects.Image | null; cooldown: number }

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

/** The boss: a crown-of-thorns starfish, thick arms and thorns. */
function drawStarfish(ctx: Ctx) {
  ctx.save()
  ctx.translate(64, 64)
  softShadow(ctx, 6, 2, 4)
  const arms = 9
  ctx.fillStyle = rgba(0x8f3fbf)
  ctx.beginPath()
  for (let i = 0; i <= arms * 2; i++) {
    const a = (i / (arms * 2)) * Math.PI * 2
    const r = i % 2 === 0 ? 60 : 30
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.fill()
  ctx.fillStyle = rgba(0xd59cf0)
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2
    ctx.beginPath()
    ctx.arc(Math.cos(a) * 40, Math.sin(a) * 40, 4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = rgba(0xb565e0)
  ctx.beginPath()
  ctx.arc(0, 0, 24, 0, Math.PI * 2)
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

/** A flat rock a tower can stand on. */
function drawSpot(ctx: Ctx) {
  drawRock(ctx, 45, 50, 84, 36)
}

/** A pearl: white with a pink sheen. */
function drawPearl(ctx: Ctx) {
  const g = ctx.createRadialGradient(13, 12, 2, 16, 16, 16)
  g.addColorStop(0, rgba(0xffffff))
  g.addColorStop(1, rgba(0xf3d6e4))
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(16, 16, 14, 0, Math.PI * 2)
  ctx.fill()
}

/** The sandy trail the urchins walk, painted once into its own small texture. */
function drawPath(ctx: Ctx) {
  ctx.save()
  ctx.translate(-PATH_BOX.x, -PATH_BOX.y)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const trace = () => {
    ctx.beginPath()
    PATH.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(6,44,85,0.25)'
  ctx.lineWidth = 64
  trace()
  ctx.strokeStyle = rgba(0xe9d6a0)
  ctx.lineWidth = 54
  trace()
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = 3
  ctx.setLineDash([10, 14])
  trace()
  ctx.restore()
}

/**
 * Reef Defense: a real tower defense. Urchins walk a winding path to the reef. Each right answer
 * earns a pearl: tap a rock to build a coral tower there or grow it (or it builds itself when the
 * wave sets off). Towers fire on their own. Every answer sends a wave; a Big question sends a
 * boss starfish. The reef's health is the game's own ending; points come from answers alone.
 */
export class ReefDefenseScene extends QuestionScene<Shell> {
  static readonly KEY = 'ReefDefenseScene'

  protected readonly retryMessage = 'Tap your shell again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private pearlText!: GameObjects.Text
  private hud!: Hud
  private urchins: Urchin[] = []
  private towers: Tower[] = []
  private spotArt: GameObjects.Image[] = []
  private shots: GameObjects.Image[] = []
  private pearls = 0
  private health = REEF_HEALTH
  private nextId = 0
  private over = false

  constructor() {
    super(ReefDefenseScene.KEY)
  }

  create() {
    this.urchins = []
    this.towers = SPOTS.map(() => ({ level: 0, art: null, cooldown: 0 }))
    this.spotArt = []
    this.shots = []
    this.pearls = 0
    this.health = REEF_HEALTH
    this.over = false

    this.atlas = buildAtlas(this, 'rd2-atlas', (add) => {
      add('urchin', 96, 96, drawUrchin)
      add('boss', 128, 128, drawStarfish)
      add('tower', 110, 150, drawTower)
      add('spot', 92, 60, drawSpot)
      add('pearl', 32, 32, drawPearl)
    })
    paintSea(this, 'rd2-sea', {
      chrome: { prompt: PROMPT },
      top: 0x7fd6e6,
      bottom: 0x0a4a80,
      rays: 1.1,
      floor: { y: FLOOR_Y, color: 0xf0dfb0 },
      scenery: false,
      seed: 11,
    })
    this.add.image(0, 0, 'rd2-sea').setOrigin(0)
    paint(this, 'rd2-path', PATH_BOX.w, PATH_BOX.h, drawPath)
    this.add.image(PATH_BOX.x, PATH_BOX.y, 'rd2-path').setOrigin(0).setDepth(0.5)
    // The reef the towers guard, on the left (one small texture, painted once).
    paint(this, 'rd2-reef', 150, 300, (ctx) => {
      drawRock(ctx, 60, 300, 130, 100)
      drawCoral(ctx, 35, 240, 140, 0xff7f6e)
      drawCoral(ctx, 90, 260, 120, 0xffc94d)
      drawCoral(ctx, 60, 300, 160, 0x8f7bff)
    })
    this.add
      .image(-10, FLOOR_Y + 6, 'rd2-reef')
      .setOrigin(0, 1)
      .setDepth(3)
    if (!this.calm) addAmbientBubbles(this, this.atlas, 5)

    // Rock spots: tap one to spend a pearl there.
    SPOTS.forEach((spot, i) => {
      const rock = this.add
        .image(spot.x, spot.y + 18, this.atlas, 'spot')
        .setDepth(1)
        .setInteractive({ useHandCursor: true })
      rock.on('pointerdown', () => this.spendPearl(i))
      this.spotArt.push(rock)
    })

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, PROMPT.y, '', {
        fontFamily: gameFont(),
        fontSize: '36px',
        fontStyle: 'bold',
        color: COLOR.ink,
        align: 'center',
        wordWrap: { width: 690 },
      })
      .setOrigin(0.5)
      .setDepth(6)
    this.pearlText = this.add
      .text(16, 128, '', {
        fontFamily: gameFont(),
        fontSize: '22px',
        fontStyle: 'bold',
        color: COLOR.ink,
        backgroundColor: '#fff3d6',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0, 0)
      .setDepth(5)
      .setVisible(false)
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(160)
    // One free tower, so the first wave isn't a walkover.
    this.build(0)

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  // Waves ---------------------------------------------------------------------------------

  update(_time: number, delta: number) {
    if (this.over) return
    const dt = Math.min(delta, 50) / 1000
    for (const u of [...this.urchins]) {
      u.distance += u.spec.speed * dt
      const p = pointAt(u.distance)
      u.x = p.x
      u.y = p.y
      u.body.setPosition(p.x, p.y)
      if (!this.calm) u.art.angle += dt * (u.spec.boss ? 20 : 60)
      if (u.distance >= PATH_LENGTH) {
        this.health = hurtReef(this.health, u.spec.damage)
        this.removeUrchin(u, false)
        this.updateHud()
      }
    }
    for (const [i, t] of this.towers.entries()) {
      if (t.level === 0) continue
      t.cooldown -= delta
      if (t.cooldown > 0) continue
      const stats = towerStats(t.level)
      const from = { x: SPOTS[i].x, y: SPOTS[i].y - 20 }
      const target = pickTarget(from, stats.range, this.urchins)
      if (!target) continue
      t.cooldown = stats.cooldownMs
      this.shoot(from, target, stats.damage)
    }
  }

  /** Sends wave `n` down the path, one urchin at a time. */
  private sendWave(n: number, big: boolean) {
    const wave = waveFor(n, big)
    const tint = urchinColor(n)
    wave.urchins.forEach((spec, i) =>
      this.time.delayedCall(i * wave.spacingMs, () => !this.over && this.spawn(spec, tint)),
    )
  }

  private spawn(spec: UrchinSpec, tint: number) {
    const start = pointAt(0)
    const art = spec.boss
      ? this.add.image(0, 0, this.atlas, 'boss').setScale(0.7)
      : this.add.image(0, 0, this.atlas, 'urchin').setTint(tint).setScale(0.55)
    const width = spec.boss ? 70 : 40
    const back = this.add.rectangle(0, spec.boss ? -54 : -34, width, 6, 0x062c55, 0.6)
    const bar = this.add
      .rectangle(-width / 2, spec.boss ? -54 : -34, width, 6, COLOR.right)
      .setOrigin(0, 0.5)
    const body = this.add.container(start.x, start.y, [art, back, bar]).setDepth(2)
    this.urchins.push({
      id: this.nextId++,
      spec,
      hp: spec.hp,
      distance: 0,
      x: start.x,
      y: start.y,
      body,
      art,
      bar,
    })
  }

  /** A bubble from the tower to the urchin; the hit lands at once, the bubble is the picture. */
  private shoot(from: { x: number; y: number }, target: Urchin, damage: number) {
    target.hp -= damage
    target.bar.setScale(Math.max(0, target.hp / target.spec.hp), 1)
    if (target.hp <= 0) this.removeUrchin(target, true)
    if (this.calm) return
    const shot =
      this.shots.find((s) => !s.visible) ??
      this.shots[this.shots.push(this.add.image(0, 0, this.atlas, KIT.bubble).setDepth(2.5)) - 1]
    shot.setPosition(from.x, from.y).setScale(0.45).setAlpha(1).setVisible(true)
    this.tweens.add({
      targets: shot,
      x: target.x,
      y: target.y,
      duration: 160,
      onComplete: () => shot.setVisible(false),
    })
  }

  private removeUrchin(u: Urchin, popped: boolean) {
    this.urchins = this.urchins.filter((o) => o !== u)
    if (!popped || this.calm) {
      u.body.destroy()
      return
    }
    this.tweens.add({
      targets: u.body,
      scale: 1.4,
      alpha: 0,
      duration: 220,
      onComplete: () => u.body.destroy(),
    })
  }

  // Pearls and towers ---------------------------------------------------------------------

  /** Spends a pearl on spot `i`: builds there, or grows the tower; at the top level, heals the reef. */
  private spendPearl(i: number) {
    if (this.pearls === 0 || this.over) return
    if (this.towers[i].level >= MAX_LEVEL) return
    this.pearls--
    this.build(i)
    this.showPearls()
  }

  private build(i: number) {
    const t = this.towers[i]
    t.level++
    t.art ??= this.add
      .image(SPOTS[i].x, SPOTS[i].y + 10, this.atlas, 'tower')
      .setOrigin(0.5, 1)
      .setDepth(1.5)
    t.art.setScale(0.36 + t.level * 0.08)
    if (!this.calm) {
      this.tweens.add({ targets: t.art, scaleY: { from: 0.2, to: t.art.scaleY }, duration: 260 })
    }
  }

  /** Unspent pearls go where `autoSpot` says, or heal the reef once every tower is grown. */
  private spendLeftovers() {
    while (this.pearls > 0) {
      this.pearls--
      const i = autoSpot(this.towers.map((t) => t.level))
      if (i === -1) this.health = Math.min(REEF_HEALTH, this.health + PEARL_HEAL)
      else this.build(i)
    }
    this.showPearls()
    this.updateHud()
  }

  private showPearls() {
    const growable = this.towers.some((t) => t.level < MAX_LEVEL)
    this.pearlText
      .setText(
        this.pearls === 1 ? '1 pearl: tap a rock to build' : `${this.pearls} pearls: tap rocks`,
      )
      .setVisible(this.pearls > 0 && growable)
    for (const [i, rock] of this.spotArt.entries()) {
      const open = this.pearls > 0 && this.towers[i].level < MAX_LEVEL
      rock.setTint(open ? 0xfff3a0 : 0xffffff)
    }
  }

  // Questions -----------------------------------------------------------------------------

  protected renderQuestion(question: PlayableQuestion): Shell[] {
    for (const c of this.choices) c.container.destroy()
    this.promptText.setText(question.prompt)
    this.updateHud()
    const count = question.choices.length
    const width = Math.min(170, (WIDTH - 60) / count - 14)
    return question.choices.map((label, index) => {
      const x = WIDTH / 2 + (index - (count - 1) / 2) * (width + 14)
      return this.createShell(label, index, x, width)
    })
  }

  private createShell(label: string, index: number, x: number, width: number): Shell {
    const plaque = this.add
      .rectangle(0, 0, width, 60, COLOR.plaque)
      .setRounded(20)
      .setStrokeStyle(4, 0x1fb5c9)
    const text = this.add
      .text(8, 1, label, {
        fontFamily: gameFont(),
        fontSize: '26px',
        fontStyle: 'bold',
        color: COLOR.ink,
      })
      .setOrigin(0.5)
    if (text.width > width - 44) text.setScale((width - 44) / text.width)
    const container = this.add
      .container(x, SHELL_Y, [plaque, text, ...this.numberBadge(-width / 2 + 4, -24, index)])
      .setDepth(5)
    const choice: Shell = { index, container, plaque, text }
    plaque.setInteractive({ useHandCursor: true })
    plaque.on('pointerdown', () => this.submit(choice))
    return choice
  }

  protected dim(chosen: Shell | null) {
    for (const s of this.choices) s.container.setAlpha(chosen && s !== chosen ? 0.5 : 1)
  }

  protected onCorrect(shell: Shell, result: AnswerResult, plan: EffectPlan) {
    shell.plaque.setStrokeStyle(8, COLOR.right)
    this.juice.play(plan, {
      x: shell.container.x,
      y: shell.container.y,
      target: shell.container,
      badgeIn: shell.container,
      popup: this.scoreLabel(result),
      popupAt: { x: shell.container.x, y: shell.container.y - 60 },
    })
    this.earnPearl(shell)
  }

  /** The pearl flies from the shell to the pearl counter. */
  private earnPearl(shell: Shell) {
    const add = () => {
      this.pearls++
      this.showPearls()
    }
    if (this.calm) return add()
    const pearl = this.add
      .image(shell.container.x, shell.container.y, this.atlas, 'pearl')
      .setDepth(7)
    this.tweens.add({
      targets: pearl,
      x: 40,
      y: 145,
      duration: 450,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pearl.destroy()
        add()
      },
    })
  }

  protected onWrong(shell: Shell, plan: EffectPlan) {
    shell.plaque.setFillStyle(COLOR.wrong)
    shell.text.setColor('#ffffff')
    this.juice.play(plan, {
      x: shell.container.x,
      y: shell.container.y,
      target: shell.container,
      badgeIn: shell.container,
    })
  }

  protected revealCorrect(shell: Shell, plan: EffectPlan) {
    shell.plaque.setStrokeStyle(8, COLOR.right)
    this.juice.play(plan, {
      x: shell.container.x,
      y: shell.container.y,
      target: shell.container,
      badgeIn: shell.container,
    })
  }

  // Every answer sends a wave (after a moment to place the pearl); none after the last answer.
  protected afterResult(result: AnswerResult) {
    const n = this.answered - 1
    if (this.answered >= this.questions.length) return
    this.time.delayedCall(WAVE_DELAY_MS, () => {
      if (this.over) return
      this.spendLeftovers()
      this.sendWave(n, result.big === true)
    })
  }

  protected updateHud() {
    this.hud.setProgress(
      `Wave ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}`,
    )
    this.hud.setScore(`Reef ${this.health}%`)
  }

  protected showFinish() {
    this.spendLeftovers()
    this.over = true
    // A current sweeps the last urchins away.
    for (const u of this.urchins) {
      if (this.calm) u.body.destroy()
      else
        this.tweens.add({
          targets: u.body,
          x: WIDTH + 80,
          alpha: 0,
          duration: 900,
          ease: 'Quad.easeIn',
          onComplete: () => u.body.destroy(),
        })
    }
    this.urchins = []
    for (const c of this.choices) c.container.setVisible(false)
    this.pearlText.setVisible(false)
    this.promptText.setText(reefOutcome(this.health))
    this.hud.setProgress('All waves done!')
  }
}
