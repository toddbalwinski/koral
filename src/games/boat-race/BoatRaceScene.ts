import type { GameObjects } from 'phaser'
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

/** Fills y0..y1 with horizontal bands blending two colors (gradients don't render in generated textures). */
function bands(g: GameObjects.Graphics, y0: number, y1: number, top: number, bottom: number) {
  const steps = 28
  const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t)
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1)
    const color =
      (lerp((top >> 16) & 255, (bottom >> 16) & 255, t) << 16) |
      (lerp((top >> 8) & 255, (bottom >> 8) & 255, t) << 8) |
      lerp(top & 255, bottom & 255, t)
    const from = y0 + ((y1 - y0) * i) / steps
    g.fillStyle(color, 1).fillRect(0, from, WIDTH, (y1 - y0) / steps + 1)
  }
}

type Buoy = Choice & { body: GameObjects.Rectangle }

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
  private promptText!: GameObjects.Text
  private hudText!: GameObjects.Text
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
    this.add.image(LINE_X, 266, 'br-finish')

    // Back lanes first so the player's boat is drawn in front.
    for (const lane of [1, 2, 3, 0]) this.boats[lane] = this.createBoat(lane)

    this.waveFront = this.add
      .tileSprite(0, 392, WIDTH, 64, 'br-wave')
      .setOrigin(0, 0)
      .setAlpha(0.45)
      .setDepth(3)

    this.add
      .rectangle(WIDTH / 2, 62, 640, 84, 0xffffff)
      .setRounded(26)
      .setDepth(7)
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
    this.hudText = this.add
      .text(WIDTH / 2, HEIGHT - 26, '', {
        fontFamily: gameFont(),
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    this.createNotice(154)

    for (let i = 0; i < SPRAY_POOL; i++) {
      this.spray.push(this.add.image(0, 0, 'br-dot').setDepth(6).setVisible(false))
    }

    this.start()
  }

  // Effects draw over the buoys (depth 5) but under the prompt (7); the HUD line is centred.
  protected juiceLayout() {
    return { depth: 6, comboAt: { x: WIDTH - 90, y: HEIGHT - 26 } }
  }

  update(_time: number, delta: number) {
    if (this.calm) return
    if (this.waveBack) this.waveBack.tilePositionX += delta * 0.018
    if (this.waveFront) this.waveFront.tilePositionX += delta * 0.045
  }

  // ---- textures: drawn once, then used as cheap images -----------------------------------

  private makeTextures() {
    const draw = (key: string, w: number, h: number, paint: (g: GameObjects.Graphics) => void) => {
      const g = this.make.graphics({ x: 0, y: 0 }, false)
      paint(g)
      g.generateTexture(key, w, h)
      g.destroy()
    }

    draw('br-bg', WIDTH, HEIGHT, (g) => {
      bands(g, 0, 140, 0x6cc8f0, 0xe2f7ff) // sky
      g.fillStyle(0xfff3b0, 0.9).fillCircle(758, 56, 26)
      g.fillStyle(0xfff3b0, 0.25).fillCircle(758, 56, 40)
      // Distant islands on the horizon.
      g.fillStyle(0x5aa88a, 1).fillEllipse(150, 142, 200, 34).fillEllipse(610, 142, 260, 44)
      g.fillStyle(0x4a9478, 1).fillEllipse(300, 143, 120, 20)
      bands(g, 140, HEIGHT, 0x37c2dc, 0x0b4f8a) // sea
      // Lane stripes and the start line.
      g.fillStyle(0xffffff, 0.07)
      for (const y of LANE_Y) g.fillRect(0, y - 24, WIDTH, 48)
      g.fillStyle(0xffffff, 0.8)
      for (let y = 150; y < 390; y += 20) g.fillRect(START_X - 62, y, 6, 12)
    })

    draw('br-wave', 128, 64, (g) => {
      g.lineStyle(2.5, 0xffffff, 0.85)
      g.beginPath()
      for (let x = 0; x <= 128; x += 4) {
        const y = 32 + 4 * Math.sin((x / 128) * Math.PI * 4)
        if (x === 0) g.moveTo(x, y)
        else g.lineTo(x, y)
      }
      g.strokePath()
    })

    draw('br-cloud', 128, 48, (g) => {
      g.fillStyle(0xffffff, 0.95)
      g.fillCircle(32, 30, 17).fillCircle(58, 22, 22).fillCircle(86, 28, 18).fillCircle(104, 33, 13)
      g.fillRect(32, 30, 72, 16)
    })

    draw('br-finish', 24, 260, (g) => {
      for (let row = 0; row < 22; row++) {
        for (let col = 0; col < 2; col++) {
          g.fillStyle((row + col) % 2 === 0 ? 0xffffff : NAVY, 1).fillRect(
            col * 12,
            row * 12,
            12,
            12,
          )
        }
      }
    })

    draw('br-dot', 12, 12, (g) => {
      g.fillStyle(0xffffff, 1).fillCircle(6, 6, 6)
    })

    // Hull and sail cosmetics only recolor the player's boat (game-design §12).
    const hull = cosmeticLook(this.options.cosmetics, 'boat-hull')?.hull as number | undefined
    const sail = cosmeticLook(this.options.cosmetics, 'boat-sail')?.sail as number[] | undefined
    BOAT_COLORS.forEach((boatColor, i) => {
      const color = i === 0 && hull !== undefined ? hull : boatColor
      draw(`br-boat-${i}`, 96, 58, (g) => {
        // Hull, with a white stripe along the top edge.
        g.fillStyle(color, 1)
        g.fillTriangle(4, 34, 92, 34, 80, 54).fillTriangle(4, 34, 80, 54, 18, 54)
        g.fillStyle(0xffffff, 1).fillRect(4, 34, 88, 5)
        // Cabin with a window, mast, and a sail with a colored stripe.
        g.fillStyle(0xffffff, 1).fillRoundedRect(28, 18, 26, 17, 4)
        g.fillStyle(NAVY, 1).fillCircle(41, 26, 4)
        g.fillStyle(NAVY, 1).fillRect(68, 4, 3, 31)
        if (i === 0 && sail) {
          // Horizontal bands across the sail triangle (72,6)-(72,32)-(92,32).
          const width = (y: number) => (20 * (y - 6)) / 26
          sail.forEach((band, k) => {
            const y0 = 6 + (26 * k) / sail.length
            const y1 = 6 + (26 * (k + 1)) / sail.length
            g.fillStyle(band, 1)
              .fillTriangle(72, y0, 72 + width(y0), y0, 72 + width(y1), y1)
              .fillTriangle(72, y0, 72 + width(y1), y1, 72, y1)
          })
        } else {
          g.fillStyle(0xffffff, 1).fillTriangle(72, 6, 72, 32, 92, 32)
          g.fillStyle(color, 1).fillTriangle(72, 22, 72, 32, 84, 32)
        }
      })
    })
  }

  private addClouds() {
    if (this.calm) {
      this.add.image(180, 96, 'br-cloud').setAlpha(0.8)
      return
    }
    ;[
      { y: 30, duration: 52000, from: -140 },
      { y: 104, duration: 74000, from: 320 },
    ].forEach(({ y, duration, from }) => {
      const cloud = this.add.image(from, y, 'br-cloud').setAlpha(0.85)
      this.tweens.add({ targets: cloud, x: WIDTH + 140, duration, repeat: -1 })
    })
  }

  // ---- boats -----------------------------------------------------------------------------

  private createBoat(index: number): Boat {
    const lane = index === 0 ? 3 : index - 1
    const hull = this.add.image(0, 0, `br-boat-${index}`).setScale(0.85)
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
      boat.progress += computerGain(i, this.current, questions)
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
    const body = this.add
      .rectangle(0, 0, width, 84, BUTTON_COLORS[index % BUTTON_COLORS.length])
      .setRounded(22)
      .setStrokeStyle(5, 0xffffff)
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
      .container(x, BUTTON_Y, [body, text, ...this.numberBadge(-width / 2 + 8, -38, index)])
      .setScale(0)
      .setDepth(5)
    const buoy: Buoy = { index, container, body }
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
    this.hudText.setText(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}  ·  Score: ${this.score}`,
    )
  }

  // ---- finish ----------------------------------------------------------------------------

  protected showFinish() {
    this.promptText.setText('Race over!')
    this.hudText.setText('All done!')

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
    const titles = [
      'You won! 🏆',
      'Second place! 🥈',
      'Third place! 🥉',
      'Fourth place. Try again!',
    ]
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
