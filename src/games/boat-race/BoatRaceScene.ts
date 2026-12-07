import type { GameObjects } from 'phaser'
import {
  addHud,
  addPromptPanel,
  buildAtlas,
  HUD_COMBO_AT,
  mix,
  paint,
  paintChrome,
  rgba,
  roundRect,
} from '@/games/shared/art'
import type { Ctx, Hud } from '@/games/shared/art'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import { computerGain, playerGain, playerPlace } from '@/games/boat-race/race'
import type { EffectPlan } from '@/games/shared/juice'
import { cosmeticLook } from '@/lib/cosmetics'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

// Layout (800x600): prompt on top, a four-lane race course in the middle, answer buoys below.
const START_X = 110
/** Where the finish line is drawn. Boats stop short of it during the race and sprint across at the end. */
const LINE_X = 722
const RACE_END_X = 640
const LANE_Y = [176, 238, 300, 362]
const BUTTON_Y = 492
const BUTTON_COLORS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]

// Boat 0 is the player (front lane); the other three are computer boats.
const BOAT_COLORS = [0xff4d6d, 0x3aa8ff, 0xffc94d, 0x4fd1a5]

const NAVY = 0x062c55
const SPRAY_POOL = 16

const HORIZON = 140
/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 62, width: 640, height: 84, depth: 7 }

/** The still course: sky, sun, islands, sea with sparkles, lane ropes and the start line. */
function paintCourse(ctx: Ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON)
  sky.addColorStop(0, rgba(0x5ab8ec))
  sky.addColorStop(1, rgba(0xdff6ff))
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, WIDTH, HORIZON)
  const sun = ctx.createRadialGradient(758, 56, 10, 758, 56, 90)
  sun.addColorStop(0, 'rgba(255,246,190,0.8)')
  sun.addColorStop(1, 'rgba(255,246,190,0)')
  ctx.fillStyle = sun
  ctx.fillRect(640, 0, 160, HORIZON)
  ctx.fillStyle = rgba(0xfff6c8)
  ctx.beginPath()
  ctx.arc(758, 56, 24, 0, Math.PI * 2)
  ctx.fill()

  // Islands on the horizon, lit from the right.
  for (const [x, w, h, tone] of [
    [150, 200, 22, 0x5aa88a],
    [300, 120, 12, 0x4a9478],
    [610, 260, 30, 0x5aa88a],
  ]) {
    const land = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
    land.addColorStop(0, rgba(mix(tone, 0x000000, 0.2)))
    land.addColorStop(1, rgba(mix(tone, 0xffffff, 0.2)))
    ctx.fillStyle = land
    ctx.beginPath()
    ctx.ellipse(x, HORIZON + 2, w / 2, h, 0, Math.PI, 0)
    ctx.fill()
  }
  const sea = ctx.createLinearGradient(0, HORIZON, 0, HEIGHT)
  sea.addColorStop(0, rgba(0x48cfe4))
  sea.addColorStop(0.45, rgba(0x1f8fc0))
  sea.addColorStop(1, rgba(0x0b4f8a))
  ctx.fillStyle = sea
  ctx.fillRect(0, HORIZON, WIDTH, HEIGHT - HORIZON)
  // Haze where the sea meets the sky.
  const haze = ctx.createLinearGradient(0, HORIZON - 8, 0, HORIZON + 14)
  haze.addColorStop(0, 'rgba(255,255,255,0)')
  haze.addColorStop(0.5, 'rgba(255,255,255,0.45)')
  haze.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = haze
  ctx.fillRect(0, HORIZON - 8, WIDTH, 22)
  // Sparkles on the water, sparser further down.
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  ctx.fillStyle = 'rgba(255,255,255,0.35)'
  for (let i = 0; i < 70; i++) {
    const y = HORIZON + 8 + rand() ** 1.6 * 300
    ctx.beginPath()
    ctx.ellipse(rand() * WIDTH, y, 3 + rand() * 6, 1, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Lanes: a faint band each, with a rope of floats between them.
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  for (const y of LANE_Y) ctx.fillRect(0, y - 24, WIDTH, 48)
  for (const y of LANE_Y.slice(0, -1).map((lane) => lane + 31)) {
    for (let x = 6, k = 0; x < WIDTH; x += 16, k++) {
      ctx.fillStyle = k % 2 ? 'rgba(255,255,255,0.7)' : 'rgba(255,90,100,0.7)'
      ctx.beginPath()
      ctx.ellipse(x, y, 4, 2.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)'
  for (let y = 150; y < 390; y += 20) ctx.fillRect(START_X - 62, y, 6, 12)
  paintChrome(ctx, { prompt: PROMPT })
}

/** A soft cloud of overlapping puffs. */
function paintCloud(ctx: Ctx) {
  for (const [x, y, r] of [
    [32, 36, 17],
    [58, 26, 22],
    [86, 32, 18],
    [104, 38, 13],
    [66, 40, 18],
  ]) {
    const puff = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 2, x, y, r)
    puff.addColorStop(0, 'rgba(255,255,255,1)')
    puff.addColorStop(1, 'rgba(225,240,250,0.95)')
    ctx.fillStyle = puff
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** The chequered finish flag line, on a shaded pole. */
function paintFinish(ctx: Ctx) {
  const pole = ctx.createLinearGradient(0, 0, 6, 0)
  pole.addColorStop(0, rgba(0xdfe8ef))
  pole.addColorStop(1, rgba(0x8a9aa6))
  ctx.fillStyle = pole
  ctx.fillRect(0, 0, 6, 264)
  for (let row = 0; row < 22; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : rgba(NAVY)
      ctx.fillRect(6 + col * 12, 2 + row * 12, 12, 12)
    }
  }
  const shade = ctx.createLinearGradient(6, 0, 30, 0)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.18)')
  ctx.fillStyle = shade
  ctx.fillRect(6, 2, 24, 264)
}

/** A sailing boat facing right; `sail` (the player's sail cosmetic) paints the sail in bands. */
function paintBoat(ctx: Ctx, color: number, sail?: number[]) {
  // Hull, shaded from the waterline down, with a white stripe along the top edge.
  const hull = ctx.createLinearGradient(0, 34, 0, 54)
  hull.addColorStop(0, rgba(mix(color, 0xffffff, 0.15)))
  hull.addColorStop(1, rgba(mix(color, 0x000000, 0.3)))
  ctx.fillStyle = hull
  ctx.beginPath()
  ctx.moveTo(4, 34)
  ctx.lineTo(92, 34)
  ctx.quadraticCurveTo(86, 50, 76, 54)
  ctx.lineTo(18, 54)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(4, 34, 88, 4)
  // Cabin with a window, and the mast.
  ctx.fillStyle = rgba(0xf4f8fb)
  roundRect(ctx, 28, 18, 26, 17, 4)
  ctx.fill()
  ctx.fillStyle = rgba(NAVY)
  ctx.beginPath()
  ctx.arc(41, 26, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillRect(68, 4, 3, 31)
  // Sail: (72,6)-(72,32)-(92,32), shaded toward the leech.
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(72, 6)
  ctx.lineTo(72, 32)
  ctx.lineTo(92, 32)
  ctx.closePath()
  ctx.clip()
  if (sail) {
    sail.forEach((band, k) => {
      ctx.fillStyle = rgba(band)
      ctx.fillRect(72, 6 + (26 * k) / sail.length, 20, 26 / sail.length + 0.5)
    })
  } else {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(72, 6, 20, 26)
    ctx.fillStyle = rgba(color)
    ctx.fillRect(72, 22, 20, 10)
  }
  const cloth = ctx.createLinearGradient(72, 0, 92, 0)
  cloth.addColorStop(0, 'rgba(0,0,0,0)')
  cloth.addColorStop(1, 'rgba(0,0,0,0.15)')
  ctx.fillStyle = cloth
  ctx.fillRect(72, 6, 20, 26)
  ctx.restore()
}

type Buoy = Choice & {
  body: GameObjects.Rectangle
  /** The darker edge under the card that makes it look raised. */
  lip: GameObjects.Rectangle
}

type Boat = {
  container: GameObjects.Container
  /** Share of the course covered so far (0 to 1 over the whole game). */
  progress: number
}

/**
 * Multiple-choice "boat race": your boat races three others. Every question is a stretch of
 * the course; a right answer sends you ahead, a wrong one barely moves you, and the other
 * boats keep a steady pace, so the more you get right the better you place.
 *
 * Kept cheap to draw: every picture is generated once into a texture, the water is two
 * scrolling tile sprites, and spray and confetti reuse a small pool of images.
 */
export class BoatRaceScene extends QuestionScene<Buoy> {
  static readonly KEY = 'BoatRaceScene'

  protected readonly retryMessage = 'Tap your answer again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud
  private boats: Boat[] = []
  private waveBack?: GameObjects.TileSprite
  private waveFront?: GameObjects.TileSprite
  private spray: GameObjects.Image[] = []
  private nextSpray = 0

  constructor() {
    super(BoatRaceScene.KEY)
  }

  create() {
    this.makeTextures()
    this.boats = []
    this.spray = []
    this.nextSpray = 0

    this.add.image(0, 0, 'br-bg').setOrigin(0, 0)
    this.addClouds()
    this.waveBack = this.add
      .tileSprite(0, 142, WIDTH, 256, 'br-wave')
      .setOrigin(0, 0)
      .setAlpha(0.22)
    this.add.image(LINE_X, 266, this.atlas, 'br-finish')

    // Back lanes first so the player's boat is drawn in front.
    for (const lane of [1, 2, 3, 0]) this.boats[lane] = this.createBoat(lane)

    this.waveFront = this.add
      .tileSprite(0, 392, WIDTH, 64, 'br-wave')
      .setOrigin(0, 0)
      .setAlpha(0.45)
      .setDepth(3)

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, 62, '', {
        fontFamily: gameFont(),
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 600 },
      })
      .setOrigin(0.5)
      .setDepth(7)
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(154)

    for (let i = 0; i < SPRAY_POOL; i++) {
      this.spray.push(this.add.image(0, 0, this.atlas, 'br-dot').setDepth(6).setVisible(false))
    }

    this.start()
  }

  // Effects draw over the buoys (depth 5) but under the prompt (7). The HUD bar is drawn at the
  // effects' depth, so the combo badge (one above) sits on it.
  protected juiceLayout() {
    return { depth: 6, comboAt: HUD_COMBO_AT }
  }

  update(_time: number, delta: number) {
    if (this.calm) return
    if (this.waveBack) this.waveBack.tilePositionX += delta * 0.018
    if (this.waveFront) this.waveFront.tilePositionX += delta * 0.045
  }

  // ---- textures: drawn once, then used as cheap images -----------------------------------

  private makeTextures() {
    // The still course: one full-screen texture.
    paint(this, 'br-bg', WIDTH, HEIGHT, paintCourse)

    // The wave line tiles as it scrolls, so it is its own small texture.
    if (!this.textures.exists('br-wave')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false)
      g.lineStyle(2.5, 0xffffff, 0.85)
      g.beginPath()
      for (let x = 0; x <= 128; x += 4) {
        const y = 32 + 4 * Math.sin((x / 128) * Math.PI * 4)
        if (x === 0) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.strokePath()
      g.generateTexture('br-wave', 128, 64)
      g.destroy()
    }

    // Everything else in one atlas. Hull and sail cosmetics only recolor the player's boat
    // (game-design §12), so they are part of its key.
    const hull = cosmeticLook(this.options.cosmetics, 'boat-hull')?.hull as number | undefined
    const sail = cosmeticLook(this.options.cosmetics, 'boat-sail')?.sail as number[] | undefined
    this.atlas = buildAtlas(this, `br-atlas-${hull}-${sail?.join('.')}`, (add) => {
      add('br-cloud', 128, 56, paintCloud)
      add('br-finish', 30, 264, paintFinish)
      add('br-dot', 12, 12, (ctx) => {
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(6, 6, 5.5, 0, Math.PI * 2)
        ctx.fill()
      })
      BOAT_COLORS.forEach((boatColor, i) => {
        const color = i === 0 && hull !== undefined ? hull : boatColor
        add(`br-boat-${i}`, 96, 58, (ctx) => paintBoat(ctx, color, i === 0 ? sail : undefined))
      })
    })
  }

  private addClouds() {
    if (this.calm) {
      this.add.image(180, 96, this.atlas, 'br-cloud').setAlpha(0.8)
      return
    }
    ;[
      { y: 30, duration: 52000, from: -140 },
      { y: 104, duration: 74000, from: 320 },
    ].forEach(({ y, duration, from }) => {
      const cloud = this.add.image(from, y, this.atlas, 'br-cloud').setAlpha(0.85)
      this.tweens.add({ targets: cloud, x: WIDTH + 140, duration, repeat: -1 })
    })
  }

  // ---- boats -----------------------------------------------------------------------------

  private createBoat(index: number): Boat {
    const lane = index === 0 ? 3 : index - 1
    const hull = this.add.image(0, 0, this.atlas, `br-boat-${index}`).setScale(0.85)
    const parts: GameObjects.GameObject[] = [hull]
    if (index === 0) {
      // Only the player's boat is labelled; the rest would crowd the lanes.
      parts.push(
        this.add
          .text(0, 38, '▲ YOU', {
            fontFamily: gameFont(),
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5)
          .setStroke('#062c55', 4),
      )
    }
    const container = this.add.container(START_X, LANE_Y[lane], parts)
    if (!this.calm) {
      this.tweens.add({
        targets: hull,
        y: 3,
        duration: 900 + index * 130,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
    return { container, progress: 0 }
  }

  private raceX(progress: number) {
    return START_X + Math.min(progress, 1) * (RACE_END_X - START_X)
  }

  /** A short burst of spray behind the player's boat. */
  private puff(x: number, y: number, count: number, tint = 0xffffff) {
    if (this.calm) return
    for (let i = 0; i < count; i++) {
      const dot = this.spray[this.nextSpray++ % this.spray.length]
      this.tweens.killTweensOf(dot)
      dot
        .setPosition(x, y)
        .setTint(tint)
        .setAlpha(0.9)
        .setScale(0.5 + Math.random() * 0.6)
        .setVisible(true)
      this.tweens.add({
        targets: dot,
        x: x - 30 - Math.random() * 50,
        y: y - 20 + Math.random() * 30,
        alpha: 0,
        duration: 500 + Math.random() * 300,
        onComplete: () => dot.setVisible(false),
      })
    }
  }

  protected afterResult(result: AnswerResult) {
    const questions = this.questions.length
    const [player, ...computer] = this.boats
    player.progress += playerGain(result.isCorrect, questions)
    computer.forEach((boat, i) => {
      boat.progress += computerGain(i, this.current, questions, this.comboStreak)
    })

    this.boats.forEach((boat, i) => {
      this.tweens.add({
        targets: boat.container,
        x: this.raceX(boat.progress),
        duration: i === 0 && result.isCorrect ? 800 : 1100,
        ease: 'Cubic.easeOut',
      })
    })

    const { x, y } = player.container
    if (result.isCorrect) {
      this.puff(x - 40, y + 20, 8)
      if (!this.calm) {
        this.tweens.add({ targets: player.container, angle: -7, duration: 220, yoyo: true })
      }
    } else if (!this.calm) {
      this.tweens.add({ targets: player.container, y: y + 6, duration: 90, yoyo: true, repeat: 3 })
    }
  }

  // ---- answer buoys ----------------------------------------------------------------------

  protected renderQuestion(question: PlayableQuestion): Buoy[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    const count = question.choices.length
    const gap = 30
    const width = Math.min(280, (720 - (count - 1) * gap) / count)
    return question.choices.map((label, index) => {
      const x = WIDTH / 2 + (index - (count - 1) / 2) * (width + gap)
      return this.createBuoy(x, label, index, width)
    })
  }

  private createBuoy(x: number, label: string, index: number, width: number): Buoy {
    // A raised card: a darker lip, the face, and a sheen across its top.
    const color = BUTTON_COLORS[index % BUTTON_COLORS.length]
    const lip = this.add.rectangle(0, 6, width, 84, mix(color, 0x000000, 0.3)).setRounded(22)
    const body = this.add
      .rectangle(0, 0, width, 84, color)
      .setRounded(22)
      .setStrokeStyle(4, 0xffffff)
    const sheen = this.add.rectangle(0, -20, width - 18, 30, 0xffffff, 0.2).setRounded(14)
    const text = this.add
      .text(0, 0, label, {
        fontFamily: gameFont(),
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    const room = width - 28
    if (text.width > room) text.setScale(room / text.width)

    const container = this.add
      .container(x, BUTTON_Y, [
        lip,
        body,
        sheen,
        text,
        ...this.numberBadge(-width / 2 + 8, -38, index),
      ])
      .setScale(0)
      .setDepth(5)
    const buoy: Buoy = { index, container, body, lip }
    body.setInteractive({ useHandCursor: true })
    body.on('pointerover', () => !this.locked && container.setScale(1.05))
    body.on('pointerout', () => !this.locked && container.setScale(1))
    body.on('pointerdown', () => this.submit(buoy))
    this.tweens.add({
      targets: container,
      scale: 1,
      duration: this.calm ? 150 : 300,
      delay: index * 70,
      ease: 'Back.easeOut',
    })
    return buoy
  }

  protected dim(chosen: Buoy | null) {
    for (const b of this.choices) b.container.setAlpha(chosen && b !== chosen ? 0.5 : 1)
  }

  protected onCorrect(buoy: Buoy, result: AnswerResult, plan: EffectPlan) {
    buoy.body.setStrokeStyle(8, 0x2ecc71)
    const player = this.boats[0].container
    // The buoy squashes and bursts; the points pop up over your boat.
    this.juice.play(plan, {
      x: buoy.container.x,
      y: buoy.container.y,
      target: buoy.container,
      badgeIn: buoy.container,
      badgeAt: { x: buoy.body.width / 2 - 8, y: -38 },
    })
    this.juice.play(
      { ...plan, squash: null, particles: null, badge: null },
      {
        x: player.x,
        y: player.y - 56,
        popup: this.scoreLabel(result),
      },
    )
  }

  protected onWrong(buoy: Buoy, plan: EffectPlan) {
    buoy.body.setFillStyle(0xe5484d)
    buoy.lip.setFillStyle(0x9b2226)
    this.juice.play(plan, {
      x: buoy.container.x,
      y: buoy.container.y,
      target: buoy.container,
      badgeIn: buoy.container,
      badgeAt: { x: buoy.body.width / 2 - 8, y: -38 },
    })
  }

  protected revealCorrect(buoy: Buoy, plan: EffectPlan) {
    buoy.body.setStrokeStyle(10, 0x2ecc71)
    this.juice.play(plan, {
      x: buoy.container.x,
      y: buoy.container.y,
      target: buoy.container,
      badgeIn: buoy.container,
      badgeAt: { x: buoy.body.width / 2 - 8, y: -38 },
    })
  }

  protected updateHud() {
    this.hud.setProgress(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}`,
    )
    this.hud.setScore(`Score: ${this.score}`)
  }

  // ---- finish ----------------------------------------------------------------------------

  protected showFinish() {
    this.promptText.setText('Race over!')
    this.hud.setProgress('All done!')

    // Rank by distance covered; the player wins ties.
    const ranking = [...this.boats].sort(
      (a, b) => b.progress - a.progress || (a === this.boats[0] ? -1 : b === this.boats[0] ? 1 : 0),
    )
    ranking.forEach((boat, place) => {
      this.tweens.add({
        targets: boat.container,
        x: 738 - place * 22,
        duration: 1000 + place * 350,
        ease: 'Sine.easeInOut',
      })
    })

    const [player, ...computer] = this.boats
    const place = playerPlace(
      player.progress,
      computer.map((boat) => boat.progress),
    )
    const titles = ['You won!', 'Second place!', 'Third place!', 'Fourth place. Try again!']
    this.time.delayedCall(1500, () => this.showBanner(titles[place]))
  }

  /** The race result; the score and buttons are on the end screen (React, game-design §7). */
  private showBanner(title: string) {
    const panel = this.add.container(WIDTH / 2, 452, [
      this.add.rectangle(0, 0, 520, 84, 0xffffff).setRounded(30).setStrokeStyle(5, 0x1fb5c9),
      this.add
        .text(0, 0, title, {
          fontFamily: gameFont(),
          fontSize: '42px',
          fontStyle: 'bold',
          color: '#062c55',
        })
        .setOrigin(0.5),
    ])
    panel.setDepth(8).setScale(0)
    this.tweens.add({
      targets: panel,
      scale: 1,
      duration: this.calm ? 150 : 420,
      ease: 'Back.easeOut',
    })
  }
}
