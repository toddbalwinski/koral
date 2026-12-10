import type { GameObjects } from 'phaser'
import {
  addHud,
  addPromptPanel,
  HUD_COMBO_AT,
  mix,
  paint,
  paintChrome,
  rgba,
} from '@/games/shared/art'
import type { Ctx, Hud } from '@/games/shared/art'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import {
  answerBoost,
  CENTERS,
  clearLine,
  CRUISE,
  FINISH_TITLE,
  GUST,
  holdBack,
  LAP,
  lapsDone,
  LINES,
  MARKS,
  marksPassed,
  PLACE,
  playerPlace,
  pointAt,
  RADIUS,
  rivalLine,
  rivalSpeed,
  ROCK,
} from '@/games/boat-race/race'
import type { Boost, Line } from '@/games/boat-race/race'
import type { EffectPlan } from '@/games/shared/juice'
import { artKey, loadArt } from '@/games/shared/kenney'
import type { ArtName } from '@/games/shared/kenney'
import { cosmeticLook } from '@/lib/cosmetics'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import { playSound } from '@/games/sound'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

// Layout (800x600): prompt on top, the island course in the middle, answer buoys below.
const BUTTON_Y = 492
const BUTTON_COLORS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]
const PROMPT = { x: WIDTH / 2, y: 62, width: 640, height: 84, depth: 7 }
/** Taps above this (on the sea) switch lines; below are the answer buoys. */
const SEA_BOTTOM = 440
const SHIP_SCALE = 0.5
/** How fast a ship slides between the inner and outer line (px/s). */
const LINE_SPEED = 160
const RIVAL_ART: ArtName[] = ['shipRed', 'shipGreen', 'shipBlue']
const SPRAY_POOL = 14
const NAVY = 0x062c55

/** A stadium (the course's shape) at `r` px from the centre line's circles. */
function stadium(ctx: Ctx, r: number) {
  const [a, b] = CENTERS
  ctx.beginPath()
  ctx.arc(a.x, a.y, r, Math.PI / 2, (Math.PI * 3) / 2)
  ctx.lineTo(b.x, b.y - r)
  ctx.arc(b.x, b.y, r, -Math.PI / 2, Math.PI / 2)
  ctx.closePath()
}

/** The still course, drawn once: open sea, the lighter racing channel, the island, the start line. */
function paintCourse(ctx: Ctx) {
  ctx.fillStyle = rgba(0x3d9ad1)
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  // A few calm ripples on the open sea (fixed, so every game looks the same).
  let seed = 11
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'
  ctx.lineWidth = 2
  for (let i = 0; i < 40; i++) {
    const x = rand() * WIDTH
    const y = 110 + rand() * 340
    ctx.beginPath()
    ctx.arc(x, y, 8, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
  }
  // The channel: a lighter band with a dashed centre line between the two racing lines.
  stadium(ctx, RADIUS + 50)
  ctx.fillStyle = rgba(0x6fc7e8)
  ctx.fill()
  stadium(ctx, RADIUS - 50)
  ctx.fillStyle = rgba(0x3d9ad1)
  ctx.fill()
  ctx.setLineDash([14, 12])
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 3
  stadium(ctx, RADIUS)
  ctx.stroke()
  ctx.setLineDash([])
  // The island, in Kenney's flat sand colours.
  stadium(ctx, RADIUS - 40)
  ctx.fillStyle = rgba(0xe3c98f)
  ctx.fill()
  stadium(ctx, RADIUS - 46)
  ctx.fillStyle = rgba(0xf3e3bb)
  ctx.fill()
  // The start and finish line across the bottom straight.
  const x = (CENTERS[0].x + CENTERS[1].x) / 2
  const y0 = CENTERS[0].y + RADIUS - 50
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#ffffff' : rgba(NAVY)
      ctx.fillRect(x - 10 + col * 10, y0 + row * 10, 10, 10)
    }
  }
  paintChrome(ctx, { prompt: PROMPT })
}

/** A wind gust: three white chevrons pointing along the course (it is rotated to the heading). */
function paintGust(ctx: Ctx) {
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const x of [8, 22, 36]) {
    ctx.beginPath()
    ctx.moveTo(x, 6)
    ctx.lineTo(x + 10, 18)
    ctx.lineTo(x, 30)
    ctx.stroke()
  }
}

type Buoy = Choice & {
  body: GameObjects.Rectangle
  /** The darker edge under the card that makes it look raised. */
  lip: GameObjects.Rectangle
}

type Ship = {
  art: GameObjects.Container | GameObjects.Image
  /** Distance sailed along the centre line (px). */
  s: number
  /** Offset from the centre line: slides toward LINES[line]. */
  offset: number
  line: Line
  boost: Boost
  boostUntil: number
}

/**
 * Boat Race: a top-down racer in the style kids know. Four Kenney pirate ships sail laps round an
 * island. Right answers fill your sails (a speed boost, longer for a Big question); between answers
 * switch between the inner and outer line (Space, ↑/↓, or tap the sea) to catch wind gusts and miss
 * rocks. Rivals keep a steady pace with a little rubber band. The placing is the game's own ending;
 * points come from answers alone.
 */
export class BoatRaceScene extends QuestionScene<Buoy> {
  static readonly KEY = 'BoatRaceScene'

  protected readonly retryMessage = 'Tap your answer again.'
  private promptText!: GameObjects.Text
  private raceText!: GameObjects.Text
  private hud!: Hud
  private player!: Ship
  private rivals: Ship[] = []
  private youLabel!: GameObjects.Text
  private gusts: GameObjects.Image[] = []
  private spray: GameObjects.Arc[] = []
  private nextSpray = 0
  private sprayIn = 0
  private racing = false
  private over = false
  private raceLine = ''

  constructor() {
    super(BoatRaceScene.KEY)
  }

  preload() {
    loadArt(this, [...RIVAL_ART, 'hull', 'sail', 'mast', 'seaRock', 'palmA', 'palmB'])
  }

  create() {
    this.rivals = []
    this.gusts = []
    this.spray = []
    this.nextSpray = 0
    this.sprayIn = 0
    this.racing = false
    this.over = false
    this.raceLine = ''

    paint(this, 'br2-course', WIDTH, HEIGHT, paintCourse)
    paint(this, 'br2-gust', 48, 36, paintGust)
    this.add.image(0, 0, 'br2-course').setOrigin(0)
    this.addIsland()
    this.addMarks()

    RIVAL_ART.forEach((key, i) => {
      const line = (i % 2) as Line
      const art = this.add.image(0, 0, artKey(key)).setScale(SHIP_SCALE).setDepth(2)
      // Rivals start a little behind the line, staggered, so the player starts in front.
      this.rivals.push(this.ship(art, -30 - i * 34, line))
    })
    this.player = this.ship(this.createPlayerArt(), 0, 1)
    this.youLabel = this.add
      .text(0, 0, 'YOU', {
        fontFamily: gameFont(),
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setStroke('#062c55', 4)
      .setDepth(3)
    for (let i = 0; i < SPRAY_POOL; i++) {
      this.spray.push(this.add.circle(0, 0, 4, 0xffffff).setDepth(1.5).setVisible(false))
    }
    this.placeShips()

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
    this.raceText = this.add
      .text(14, 114, '', {
        fontFamily: gameFont(),
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#062c55',
        backgroundColor: '#fff3d6',
        padding: { x: 10, y: 5 },
      })
      .setDepth(7)
    this.add
      .text(WIDTH - 14, 114, 'Space or tap the sea: switch line', {
        fontFamily: gameFont(),
        fontSize: '15px',
        color: '#ffffff',
      })
      .setOrigin(1, 0)
      .setStroke('#062c55', 4)
      .setDepth(7)
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(160)
    this.showRace()

    const keyboard = this.input.keyboard
    if (keyboard) {
      keyboard.addCapture('SPACE,UP,DOWN')
      keyboard.on('keydown', (event: KeyboardEvent) => {
        if (event.repeat) return
        if (['Space', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS'].includes(event.code))
          this.switchLine()
      })
    }
    this.input.on('pointerdown', (pointer: { y: number }, over: unknown[]) => {
      if (over.length === 0 && pointer.y > 104 && pointer.y < SEA_BOTTOM) this.switchLine()
    })

    this.start()
  }

  // Effects draw over the buoys (depth 5) but under the prompt (7). The HUD bar is drawn at the
  // effects' depth, so the combo badge (one above) sits on it.
  protected juiceLayout() {
    return { depth: 6, comboAt: HUD_COMBO_AT }
  }

  // The race starts once the first question is open to answer ("Ready?" is over).
  protected startClock() {
    super.startClock()
    if (!this.over) this.racing = true
  }

  // Course -------------------------------------------------------------------------------

  private addIsland() {
    const [a, b] = CENTERS
    for (const [x, y, key, s] of [
      [a.x + 10, a.y - 8, 'palmA', 0.9],
      [a.x + 70, a.y + 18, 'palmB', 0.7],
      [(a.x + b.x) / 2, a.y - 4, 'palmA', 1],
      [b.x - 80, b.y + 14, 'palmB', 0.8],
      [b.x - 6, b.y - 10, 'palmA', 0.85],
    ] as const) {
      this.add.image(x, y, artKey(key)).setScale(s).setDepth(0.5)
    }
  }

  /** Each mark: a rock on one line and a gust on the other. */
  private addMarks() {
    for (const mark of MARKS) {
      const gustAt = pointAt(mark.s, LINES[mark.gust])
      const rockAt = pointAt(mark.s, LINES[1 - mark.gust])
      this.add.image(rockAt.x, rockAt.y, artKey('seaRock')).setScale(0.6).setDepth(1)
      const gust = this.add
        .image(gustAt.x, gustAt.y, 'br2-gust')
        .setRotation(gustAt.heading)
        .setAlpha(0.85)
        .setDepth(1)
      this.gusts.push(gust)
      if (!this.calm) {
        this.tweens.add({
          targets: gust,
          alpha: 0.4,
          scale: 1.12,
          duration: 700,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      }
    }
  }

  // Ships --------------------------------------------------------------------------------

  private ship(art: Ship['art'], s: number, line: Line): Ship {
    return { art, s, offset: LINES[line], line, boost: GUST, boostUntil: 0 }
  }

  /** The player's ship from parts, so hull and sail cosmetics only change their colours (§12). */
  private createPlayerArt() {
    const hullTint = cosmeticLook(this.options.cosmetics, 'boat-hull')?.hull as number | undefined
    const stripes = cosmeticLook(this.options.cosmetics, 'boat-sail')?.sail as number[] | undefined
    const hull = this.add.image(0, 0, artKey('hull'))
    if (hullTint !== undefined) hull.setTint(mix(hullTint, 0xffffff, 0.35))
    const sail = this.add.image(0, -6, stripes ? this.stripedSail(stripes) : artKey('sail'))
    const mast = this.add.image(0, -24, artKey('mast'))
    return this.add.container(0, 0, [hull, sail, mast]).setScale(SHIP_SCALE).setDepth(2.5)
  }

  /**
   * The Kenney sail with a sail cosmetic's stripes multiplied over it (so the cloth keeps its shading),
   * made once per set of colours.
   */
  private stripedSail(colors: number[]): string {
    const key = `br2-sail-${colors.join('.')}`
    if (this.textures.exists(key)) return key
    const source = this.textures.get(artKey('sail')).getSourceImage() as HTMLImageElement
    const canvas = this.textures.createCanvas(key, source.width, source.height)
    const ctx = canvas?.getContext()
    if (!canvas || !ctx) return artKey('sail')
    ctx.drawImage(source, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    const band = source.width / colors.length
    colors.forEach((color, i) => {
      ctx.fillStyle = rgba(color)
      ctx.fillRect(Math.floor(i * band), 0, Math.ceil(band), source.height)
    })
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(source, 0, 0)
    canvas.refresh()
    return key
  }

  private switchLine() {
    if (this.over) return
    this.player.line = this.player.line === 0 ? 1 : 0
    playSound('click')
  }

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 1000
    if (this.racing) {
      const p = this.player
      const before = p.s
      p.s += CRUISE * (time < p.boostUntil ? p.boost.factor : 1) * dt
      // What the player meets depends on the line it is nearest.
      const line: Line = p.offset < 0 ? 0 : 1
      for (const met of marksPassed(before, p.s, line)) {
        this.meet(met.kind, met.mark, time)
      }
      this.rivals.forEach((r, i) => {
        // Rivals steer for the next mark's gust (most of the time), taking the other line when
        // theirs is busy, and hold back behind a ship they can't get round.
        const others = [p, ...this.rivals.filter((o) => o !== r)]
        const before = r.s
        const next = MARKS.findIndex((m) => m.s > r.s % LAP)
        r.line = clearLine(rivalLine(i, next === -1 ? 0 : next), r.s, others)
        r.s = holdBack(before, r.s + rivalSpeed(i, r.s, p.s) * dt, r.line, others)
      })
      if (time < p.boostUntil && p.boost.factor > 1) this.wake(dt)
      this.showRace()
    }
    for (const ship of [this.player, ...this.rivals]) {
      const target = LINES[ship.line]
      const step = LINE_SPEED * dt
      ship.offset += Math.max(-step, Math.min(step, target - ship.offset))
    }
    this.placeShips()
  }

  private placeShips() {
    for (const ship of [this.player, ...this.rivals]) {
      const at = pointAt(ship.s, ship.offset)
      // In the art the bow (the pointed end) faces down; the heading is measured from +x.
      ship.art.setPosition(at.x, at.y).setRotation(at.heading - Math.PI / 2)
    }
    this.youLabel.setPosition(this.player.art.x, this.player.art.y - 30)
  }

  private meet(kind: 'gust' | 'rock', mark: number, time: number) {
    const p = this.player
    if (kind === 'gust') {
      // A gust never cuts short a stronger boost already running.
      if (!(time < p.boostUntil && p.boost.factor > GUST.factor)) {
        p.boost = GUST
        p.boostUntil = time + GUST.ms
      }
      playSound('correct')
      if (!this.calm) {
        this.tweens.add({ targets: this.gusts[mark], scale: 1.6, duration: 160, yoyo: true })
      }
    } else {
      p.boost = ROCK
      p.boostUntil = time + ROCK.ms
      playSound('wrong')
      if (!this.calm) {
        this.tweens.add({
          targets: p.art,
          scale: SHIP_SCALE * 0.85,
          duration: 90,
          yoyo: true,
          repeat: 2,
        })
      }
    }
  }

  /** White spray behind the player's ship while its sails are full. */
  private wake(dt: number) {
    if (this.calm) return
    this.sprayIn -= dt
    if (this.sprayIn > 0) return
    this.sprayIn = 0.08
    const dot = this.spray[this.nextSpray++ % this.spray.length]
    const at = pointAt(this.player.s - 22, this.player.offset + (Math.random() - 0.5) * 14)
    this.tweens.killTweensOf(dot)
    dot.setPosition(at.x, at.y).setAlpha(0.9).setScale(1).setVisible(true)
    this.tweens.add({
      targets: dot,
      alpha: 0,
      scale: 0.3,
      duration: 500,
      onComplete: () => dot.setVisible(false),
    })
  }

  private place() {
    return playerPlace(
      this.player.s,
      this.rivals.map((r) => r.s),
    )
  }

  private showRace() {
    const lap = Math.min(lapsDone(this.player.s) + 1, 99)
    const line = `Lap ${lap} · ${PLACE[this.place()]}`
    if (line !== this.raceLine) {
      this.raceLine = line
      this.raceText.setText(line)
    }
  }

  protected afterResult(result: AnswerResult) {
    if (!result.isCorrect || this.over) return
    const boost = answerBoost(result.big === true)
    this.player.boost = boost
    this.player.boostUntil = this.time.now + boost.ms
  }

  // Answer buoys ---------------------------------------------------------------------------

  protected renderQuestion(question: PlayableQuestion): Buoy[] {
    for (const c of this.choices) c.container.destroy()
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
    fitLabel(text, { width: width - 28, height: 62 })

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
    const player = this.player.art
    // The buoy squashes and bursts; the points pop up over your ship.
    this.juice.play(plan, {
      x: buoy.container.x,
      y: buoy.container.y,
      target: buoy.container,
      badgeIn: buoy.container,
      badgeAt: { x: buoy.body.width / 2 - 8, y: -38 },
    })
    this.juice.play(
      { ...plan, squash: null, particles: null, badge: null },
      { x: player.x, y: player.y - 50, popup: this.scoreLabel(result) },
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

  // Finish ---------------------------------------------------------------------------------

  protected showFinish() {
    this.racing = false
    this.over = true
    const place = this.place()
    this.showRace()
    for (const c of this.choices) c.container.setVisible(false)
    this.promptText.setText('Race over!')
    this.hud.setProgress('All done!')
    this.time.delayedCall(this.calm ? 200 : 700, () => this.showBanner(FINISH_TITLE[place]))
  }

  /** The race result; the score and buttons are on the end screen (React, game-design §7). */
  private showBanner(title: string) {
    const laps = lapsDone(this.player.s)
    const panel = this.add.container(WIDTH / 2, 492, [
      this.add.rectangle(0, 0, 560, 96, 0xffffff).setRounded(30).setStrokeStyle(5, 0x1fb5c9),
      this.add
        .text(0, -14, title, {
          fontFamily: gameFont(),
          fontSize: '40px',
          fontStyle: 'bold',
          color: '#062c55',
        })
        .setOrigin(0.5),
      this.add
        .text(0, 26, `${laps} ${laps === 1 ? 'lap' : 'laps'} sailed`, {
          fontFamily: gameFont(),
          fontSize: '20px',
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
