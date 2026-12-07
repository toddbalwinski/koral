import { Math as PMath } from 'phaser'
import type { GameObjects, Input, Time } from 'phaser'
import {
  ART,
  buildRunnerTextures,
  DECOR_KEYS,
  FLOOR,
  FLIPPER_ROOT,
  WALL_KEYS,
  SHELL_ORIGIN,
} from '@/games/reef-runner/art'
import { CARD_SHADOW_SLICE, CARD_SHADOW_SPREAD, KIT } from '@/games/shared/art'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { cosmeticLook } from '@/lib/cosmetics'
import { GO_MS, readingMs } from '@/games/shared/pacing'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice, FinishReason, QuestionSceneData } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'
import { artKey, loadArt } from '@/games/shared/kenney'
import { playSound } from '@/games/sound'
import {
  GATE_CLEAR_PX,
  HIT_RANGE,
  nextPickup,
  pearlLine,
  PICKUP_SPEED,
  SPAWN_MS,
  touch,
} from '@/games/reef-runner/pickups'
import type { PickupKind } from '@/games/reef-runner/pickups'

const HUD_HEIGHT = 56
const FIELD_BOTTOM = HEIGHT - HUD_HEIGHT
const TURTLE_Y = FIELD_BOTTOM - 56
/** Gates stop with their bottom edge here, just in front of the turtle's nose. */
const GATE_STOP = TURTLE_Y - 50
const MAX_LANES = 4
const DECOR_COUNT = 7
/**
 * The reef walls along both sides are closer than the floor, so they pass faster: this many times
 * the floor's speed (parallax). Plankton specks, closer still, pass faster again. With reduced
 * motion everything moves with the floor.
 */
const WALL_PARALLAX = 1.6
const SPECK_PARALLAX = 2.4
/** Coral pieces per wall, and sea fans per wall. */
const WALL_PIECES = 6
const FANS_PER_WALL = 2
const SPECKS = 16
/** A school of fish crosses the reef every so often (not with reduced motion). */
const SCHOOL_EVERY_MS = { min: 6000, max: 11000 }
const SCHOOL_MS = 7000
/** Where each fish swims in the school, relative to the leader (facing right). */
const SCHOOL_SHAPE = [
  [0, 0],
  [-26, -14],
  [-26, 14],
  [-50, -26],
  [-50, 0],
  [-50, 26],
]
const SCHOOL_TINTS = [0xffd34d, 0x7fd8ff, 0xff9a6b, 0xb9a4ff]
const SCHOOL_SCALE = 1.3
/** How long a gate takes to reach the turtle once it starts moving. */
const APPROACH_MS = 7000
/** How long the gate takes to rush in after an early submit. */
const DASH_MS = 300
/** Bubbles that circle the turtle while an answer is being graded. */
const SWIRL_COUNT = 10
/** Bubbles in the HUD streak meter; the server adds +500 points per streak step, up to 4 steps. */
const STREAK_MAX = 5
/** The streak bubbles' size: the bubble texture is 32px across. */
const STREAK_SCALE = 0.72
/** A drag at least this far sideways counts as a swipe rather than a tap. */
const SWIPE_DISTANCE = 40

const COLOR = {
  navy: 0x062c55,
  teal: 0x1fb5c9,
  white: 0xffffff,
  floor: 0x2a8fb5,
  shell: 0x2e7d4f,
  shellEdge: 0x1b4d30,
  shellInner: 0x4caf6e,
  skin: 0x6cc785,
  flipper: 0x3f9e5b,
  coral: 0xff7f6e,
  /** The coral card's raised lip, and the darker lips under marked cards. */
  coralLip: 0xd9594a,
  right: 0x1e8449,
  rightLip: 0x14592f,
  wrong: 0xc0392b,
  wrongLip: 0x7d241b,
}

/**
 * ready: the gate waits at the top while the player reads (first gate, and after a failed save).
 * approach: the gate swims toward the turtle.
 * dash: the player chose to go now (↑ or swipe up) and the gate rushes in.
 * waiting: the answer is with React for grading.
 * feedback: showing right or wrong (or "Oops" after a failed save), then moving on.
 * done: the end screen.
 */
type Phase = 'ready' | 'approach' | 'dash' | 'waiting' | 'feedback' | 'done'

/** One lane's card in the gate; `container` sits inside the gate's container. */
type Lane = Choice & {
  /** The darker edge under the card that makes it look raised. */
  lip: GameObjects.Rectangle
  frame: GameObjects.Rectangle
  card: GameObjects.Rectangle
  text: GameObjects.Text
  badge: GameObjects.Arc
  /** The lane number, swapped for ✓ or ✗ so feedback doesn't rely on colour alone. */
  digit: GameObjects.Text
}

type Gate = {
  container: GameObjects.Container
  lanes: Lane[]
  kelp: GameObjects.Image[]
  /** Card height; the gate's y is the middle of its cards. */
  height: number
  startY: number
  endY: number
}

/**
 * Multiple-choice "reef runner": a sea turtle swims up a reef with one lane per choice, and
 * the lane it's in when a gate arrives is its answer. Grading, points, lives, endless rounds,
 * retries, and finishing come from QuestionScene; this scene adds the reef, steering, and its
 * own pacing: "Ready?" before the first gate, then one continuous swim (`beginQuestion`), a
 * swim-through after each answer (`advance`), and a replay from "Ready?" after a failed save
 * (`retry`). It never has a timer: the gates set the pace.
 */
export class ReefRunnerScene extends QuestionScene<Lane> {
  static readonly KEY = 'ReefRunnerScene'
  protected readonly retryMessage = "Let's try that one again."
  // Reef Runner paces its own first gate ("Ready?") and steers with the keys.
  protected readyFirst = false
  protected keyChoices = false

  /** How long the player took, fixed when they answer (on arrival or on ↑). */
  private answerMs = 0
  /** Gates shown so far, for the endless HUD; also tells the first gate apart. */
  private gateNumber = 0
  private phase: Phase = 'ready'
  private laneCount = 2
  private lane = 0
  /** Reef scroll speed in px/s, matched to the current gate's approach so they move together. */
  private swimSpeed = 30
  /** Multiplies swimSpeed; tweened to slow the reef down and speed it back up. */
  private world = { speed: 1 }
  private fieldTop = 0
  private gate: Gate | null = null
  private readyTimer: Time.TimerEvent | null = null
  private swirlOn = false
  private swirlAngle = 0
  private streak = 0

  /** The key of the texture atlas that holds all the art but the floor (art.ts). */
  private atlas = ''
  private floor!: GameObjects.TileSprite
  private decor: GameObjects.Image[] = []
  private walls: GameObjects.Image[] = []
  private fans: GameObjects.Image[] = []
  private specks: GameObjects.Image[] = []
  private school: GameObjects.Container | null = null
  private laneStrips: GameObjects.Image[] = []
  private laneLines!: GameObjects.Graphics
  private turtle!: GameObjects.Container
  private wake: GameObjects.Particles.ParticleEmitter | null = null
  private promptShadow!: GameObjects.NineSlice
  private promptPanel!: GameObjects.Rectangle
  private promptText!: GameObjects.Text
  private progressText!: GameObjects.Text
  private scorePill!: GameObjects.Rectangle
  private scoreText!: GameObjects.Text
  /** "Ready?" and "Go!": a pill (`bannerPill`) behind the text (`bannerText`). */
  private banner!: GameObjects.Container
  private bannerPill!: GameObjects.Rectangle
  private bannerText!: GameObjects.Text
  private swirl: GameObjects.Image[] = []
  private streakBubbles: GameObjects.Image[] = []
  private lifeIcons: GameObjects.Container[] = []
  /** The runner layer (pickups.ts): pooled pickups, the time to the next one, and the run's pearls. */
  private pickups: { art: GameObjects.Image; lane: number; kind: PickupKind; live: boolean }[] = []
  private lastPickup: { lane: number; kind: PickupKind } | null = null
  private spawnIn = 0
  private pearls = 0
  private pearlText!: GameObjects.Text

  constructor() {
    super(ReefRunnerScene.KEY)
  }

  init(data: QuestionSceneData) {
    // The gates set the pace, so a stored timer never applies here.
    super.init({ ...data, options: { ...data.options, timeLimitSeconds: null } })
    this.answerMs = 0
    this.gateNumber = 0
    this.phase = 'ready'
    this.lane = 0
    this.world = { speed: 1 }
    this.gate = null
    this.readyTimer = null
    this.swirlOn = false
    this.streak = 0
    this.wake = null
    this.decor = []
    this.walls = []
    this.fans = []
    this.specks = []
    this.school = null
    this.laneStrips = []
    this.swirl = []
    this.streakBubbles = []
    this.lifeIcons = []
    this.pickups = []
    this.lastPickup = null
    this.spawnIn = 0
    this.pearls = 0
  }

  preload() {
    loadArt(this, ['bubble', 'fishEel', 'fishPuffer'])
  }

  // Effects draw under the prompt and HUD (6); the HUD's streak bubbles are the combo display.
  protected juiceLayout() {
    return { depth: 5, comboAt: null }
  }

  create() {
    // A shell cosmetic only changes the shell's colors (game-design §12).
    const look = cosmeticLook(this.options.cosmetics, 'reef-shell')
    this.atlas = buildRunnerTextures(this, {
      shell: (look?.shell as number) ?? COLOR.shell,
      edge: (look?.shellEdge as number) ?? COLOR.shellEdge,
      inner: (look?.shellInner as number) ?? COLOR.shellInner,
    })
    this.drawReef()
    this.createReefWalls()
    this.createReefLife()
    this.createLanes()
    this.turtle = this.createTurtle()
    this.createSwirl()
    this.createPromptAndHud()
    this.pearlText = this.add
      .text(12, 0, '', {
        fontFamily: gameFont(),
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#062c55',
        backgroundColor: '#fff3d6',
        padding: { x: 8, y: 4 },
      })
      .setDepth(6)
      .setVisible(false)
    this.setUpInput()
    this.start()
  }

  update(time: number, delta: number) {
    const dy = (this.swimSpeed * this.world.speed * delta) / 1000
    this.floor.tilePositionY -= dy
    // Recycle decorations that scroll off the bottom back to the top.
    for (const item of this.decor) {
      item.y += dy
      if (item.y > FIELD_BOTTOM + 60) {
        item.y -= FIELD_BOTTOM + 120
        this.placeDecor(item)
      }
    }
    this.moveReefLife(dy, delta)

    const gate = this.gate
    if (gate && this.phase === 'approach') {
      gate.container.y = Math.min(gate.container.y + dy, gate.endY)
      if (gate.container.y >= gate.endY) this.arrive()
    }

    this.runPickups(delta)

    if (this.swirlOn) {
      this.swirlAngle += delta * 0.004
      this.swirl.forEach((bubble, i) => {
        const angle = this.swirlAngle + (i * Math.PI * 2) / SWIRL_COUNT
        const radius = 52 + Math.sin(time / 180 + i) * 8
        bubble.setPosition(
          this.turtle.x + Math.cos(angle) * radius,
          this.turtle.y + Math.sin(angle) * radius * 0.85,
        )
      })
    }
  }

  // Runner layer -------------------------------------------------------------

  /**
   * Between gates pearls and hazards come out from under the gate and down the lanes. They start once
   * the reading time is over (the clock runs) and stop when the gate is within GATE_CLEAR_PX of the
   * turtle; only while swimming do they touch.
   */
  private runPickups(delta: number) {
    const gate = this.gate
    const speed = this.swimSpeed * this.world.speed
    if (gate && this.phase === 'approach' && this.readyTimer === null && speed > 0) {
      const gateBottom = gate.container.y + gate.height / 2
      this.spawnIn -= delta
      if (this.spawnIn <= 0 && this.turtle.y - gateBottom > GATE_CLEAR_PX) {
        this.spawnIn = SPAWN_MS
        this.spawnPickup(gateBottom + 20)
      }
    }
    const dy = (PICKUP_SPEED * this.world.speed * delta) / 1000
    for (const p of this.pickups) {
      if (!p.live) continue
      p.art.y += dy
      if (
        this.phase === 'approach' &&
        p.lane === this.lane &&
        Math.abs(p.art.y - this.turtle.y) < HIT_RANGE
      ) {
        this.touchPickup(p)
      } else if (p.art.y > FIELD_BOTTOM + 30) {
        p.live = false
        p.art.setVisible(false)
      }
    }
  }

  private spawnPickup(y: number) {
    const next = nextPickup(Math.random, this.laneCount, this.lastPickup)
    this.lastPickup = next
    let slot = this.pickups.find((p) => !p.live && !p.art.visible)
    if (!slot) {
      slot = {
        art: this.add.image(0, 0, artKey('bubble')).setDepth(2.5),
        lane: 0,
        kind: 'pearl',
        live: false,
      }
      this.pickups.push(slot)
    }
    const key = next.kind === 'pearl' ? 'bubble' : next.kind === 'eel' ? 'fishEel' : 'fishPuffer'
    slot.art
      .setTexture(artKey(key))
      .setScale(next.kind === 'pearl' ? 0.7 : 1)
      .setTint(next.kind === 'pearl' ? 0xffe4f2 : 0xffffff)
      .setAngle(next.kind === 'pearl' ? 0 : 90)
      .setAlpha(1)
      .setPosition(this.laneX(next.lane), y)
      .setVisible(true)
    Object.assign(slot, { lane: next.lane, kind: next.kind, live: true })
  }

  private touchPickup(p: (typeof this.pickups)[number]) {
    p.live = false
    this.pearls = touch(this.pearls, p.kind)
    this.showPearls()
    if (p.kind === 'pearl') playSound('click')
    else this.bonk()
    if (this.calm) {
      p.art.setVisible(false)
      return
    }
    this.tweens.add({
      targets: p.art,
      scale: p.art.scale * 1.6,
      alpha: 0,
      duration: 180,
      onComplete: () => p.art.setVisible(false),
    })
  }

  /** A hazard knocks a pearl loose: the turtle blinks (no motion with reduced motion). */
  private bonk() {
    playSound('wrong')
    if (this.calm) return
    this.tweens.add({ targets: this.turtle, alpha: 0.35, duration: 90, yoyo: true, repeat: 2 })
  }

  private showPearls() {
    this.pearlText.setText(`Pearls: ${this.pearls}`).setVisible(true)
  }

  private clearPickups() {
    for (const p of this.pickups) {
      p.live = false
      p.art.setVisible(false)
    }
  }

  // Scenery ------------------------------------------------------------------

  private drawReef() {
    this.floor = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, FLOOR)

    // A fixed pool of coral, rocks, starfish, and sea grass that wraps around as the reef scrolls.
    for (let i = 0; i < DECOR_COUNT; i++) {
      const item = this.add.image(
        0,
        (i * (FIELD_BOTTOM + 120)) / DECOR_COUNT - 60,
        this.atlas,
        DECOR_KEYS[0],
      )
      this.placeDecor(item)
      this.decor.push(item)
    }

    // A few ambient bubbles drifting up (none with reduced motion).
    if (this.calm) return
    for (let i = 0; i < 6; i++) {
      const bubble = this.add
        .image((i * 137 + 60) % WIDTH, FIELD_BOTTOM, this.atlas, KIT.bubble)
        .setScale(0.3 + (i % 3) * 0.12)
        .setAlpha(0.8)
        .setDepth(1)
      this.tweens.add({
        targets: bubble,
        y: -20,
        x: bubble.x + (i % 2 ? 20 : -20),
        duration: 8000 + (i % 3) * 1500,
        delay: i * 900,
        repeat: -1,
      })
    }
  }

  /** Turns a scenery item into a random piece at a random spot across the reef. */
  private placeDecor(item: GameObjects.Image) {
    item
      .setFrame(DECOR_KEYS[PMath.Between(0, DECOR_KEYS.length - 1)])
      .setX(PMath.Between(30, WIDTH - 30))
      // Only a small turn, so the baked-in shadows still fall the same way.
      .setAngle(PMath.Between(-20, 20))
      .setScale(PMath.FloatBetween(0.6, 0.95))
      .setAlpha(0.85)
  }

  /**
   * Coral walls along both sides: big pieces mostly off-screen, with sea fans swaying on them.
   * They are closer than the floor, so they pass faster (see `moveReefLife`), and each piece
   * that scrolls off the bottom comes back at the top as a different one.
   */
  private createReefWalls() {
    const span = FIELD_BOTTOM + 160
    for (const right of [false, true]) {
      for (let i = 0; i < WALL_PIECES; i++) {
        const piece = this.add
          .image(0, (i * span) / WALL_PIECES - 80, this.atlas, WALL_KEYS[0])
          .setDepth(0.9)
        this.placeWallPiece(piece, right)
        this.walls.push(piece)
      }
      for (let i = 0; i < FANS_PER_WALL; i++) {
        // A fan grows from its root at the wall and leans in over the reef.
        const fan = this.add
          .image(0, (i * span) / FANS_PER_WALL + 60, this.atlas, ART.fan)
          .setOrigin(0.5, 0.95)
          .setAngle(right ? -70 : 70)
          .setDepth(0.95)
        this.placeFan(fan, right)
        this.fans.push(fan)
        if (this.calm) continue
        this.tweens.add({
          targets: fan,
          angle: fan.angle + (right ? -10 : 10),
          duration: 1600 + i * 500,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      }
    }
  }

  /** A random wall piece, its middle off the edge so only its inner side shows. */
  private placeWallPiece(piece: GameObjects.Image, right: boolean) {
    const inset = PMath.Between(-22, 12)
    piece
      .setFrame(WALL_KEYS[PMath.Between(0, WALL_KEYS.length - 1)])
      .setX(right ? WIDTH - inset : inset)
      .setScale(PMath.FloatBetween(0.75, 1.05))
      .setAngle(PMath.Between(-15, 15))
  }

  private placeFan(fan: GameObjects.Image, right: boolean) {
    const inset = PMath.Between(8, 28)
    fan.setX(right ? WIDTH - inset : inset).setScale(PMath.FloatBetween(0.75, 1.05))
  }

  /** Plankton drifting through the water, and the fish schools (none with reduced motion). */
  private createReefLife() {
    if (this.calm) return
    for (let i = 0; i < SPECKS; i++) {
      this.specks.push(
        this.add
          .image(PMath.Between(0, WIDTH), PMath.Between(0, FIELD_BOTTOM), this.atlas, ART.speck)
          .setScale(PMath.FloatBetween(0.5, 1.3))
          .setAlpha(PMath.FloatBetween(0.35, 0.7))
          .setDepth(1.2),
      )
    }
    this.time.delayedCall(PMath.Between(2000, 4000), () => this.swimSchool())
  }

  /** Scrolls the walls, fans and plankton at their own speeds; `dy` is the floor's step. */
  private moveReefLife(dy: number, delta: number) {
    const near = this.calm ? dy : dy * WALL_PARALLAX
    const span = FIELD_BOTTOM + 160
    for (const piece of this.walls) {
      piece.y += near
      if (piece.y > FIELD_BOTTOM + 80) {
        piece.y -= span
        this.placeWallPiece(piece, piece.x > WIDTH / 2)
      }
    }
    for (const fan of this.fans) {
      fan.y += near
      if (fan.y > FIELD_BOTTOM + 100) {
        fan.y -= span
        this.placeFan(fan, fan.x > WIDTH / 2)
      }
    }
    // Plankton drifts a little even when the reef stops, so the water never looks frozen.
    for (const speck of this.specks) {
      speck.y += dy * SPECK_PARALLAX + delta * 0.012
      if (speck.y > FIELD_BOTTOM) speck.setPosition(PMath.Between(0, WIDTH), -8)
    }
    if (this.school) this.school.y += dy * 0.5
  }

  /** Sends a school of fish across the reef, then plans the next one. */
  private swimSchool() {
    if (this.phase === 'done') return
    if (!this.school) {
      const fish = SCHOOL_SHAPE.map(([x, y], i) => {
        const one = this.add.image(x, y, this.atlas, ART.fish)
        this.tweens.add({
          targets: one,
          angle: { from: -10, to: 10 },
          duration: 160 + i * 15,
          yoyo: true,
          repeat: -1,
        })
        return one
      })
      this.school = this.add.container(0, 0, fish).setDepth(0.8).setAlpha(0.9)
    }
    const school = this.school
    const fromLeft = Math.random() < 0.5
    const tint = SCHOOL_TINTS[PMath.Between(0, SCHOOL_TINTS.length - 1)]
    for (const fish of school.list as GameObjects.Image[]) fish.setTint(tint)
    school
      .setPosition(fromLeft ? -80 : WIDTH + 80, PMath.Between(this.fieldTop + 60, TURTLE_Y - 90))
      .setScale(fromLeft ? SCHOOL_SCALE : -SCHOOL_SCALE, SCHOOL_SCALE)
      .setVisible(true)
    this.tweens.add({
      targets: school,
      x: fromLeft ? WIDTH + 80 : -80,
      duration: SCHOOL_MS,
      onComplete: () => {
        school.setVisible(false)
        this.time.delayedCall(PMath.Between(SCHOOL_EVERY_MS.min, SCHOOL_EVERY_MS.max), () =>
          this.swimSchool(),
        )
      },
    })
  }

  private createLanes() {
    for (let i = 0; i < MAX_LANES; i++) {
      this.laneStrips.push(this.add.image(0, 0, this.atlas, ART.beam).setOrigin(0).setAlpha(0))
    }
    this.laneLines = this.add.graphics()
  }

  /** Sizes the lanes for the current question's choice count and prompt height. */
  private layoutLanes() {
    const width = this.laneWidth()
    this.laneLines.clear().fillStyle(COLOR.white, 0.3)
    for (let i = 0; i < MAX_LANES; i++) {
      const visible = i < this.laneCount
      this.laneStrips[i]
        .setVisible(visible)
        .setPosition(i * width, this.fieldTop)
        .setDisplaySize(width, FIELD_BOTTOM - this.fieldTop)
      if (visible && i > 0) {
        // Dotted divider between lanes.
        for (let y = this.fieldTop + 10; y < FIELD_BOTTOM; y += 18) {
          this.laneLines.fillCircle(i * width, y, 2.5)
        }
      }
    }
    this.highlightLane()
  }

  /** Lights the turtle's lane with a beam; the light fades across when it changes lanes. */
  private highlightLane() {
    this.laneStrips.forEach((strip, i) => {
      const alpha = i === this.lane ? 1 : 0
      this.tweens.killTweensOf(strip)
      if (this.calm) strip.setAlpha(alpha)
      else this.tweens.add({ targets: strip, alpha, duration: 140 })
    })
  }

  private createTurtle(): GameObjects.Container {
    // Flipper images point right from their root; the left ones are mirrored.
    const flipper = (key: string, x: number, y: number, angle: number, left: boolean) =>
      this.add
        .image(x, y, this.atlas, key)
        .setOrigin(left ? 1 - FLIPPER_ROOT.x : FLIPPER_ROOT.x, FLIPPER_ROOT.y)
        .setFlipX(left)
        .setAngle(angle)
    const frontLeft = flipper(ART.frontFlipper, -20, -16, 30, true)
    const frontRight = flipper(ART.frontFlipper, 20, -16, -30, false)
    const backLeft = flipper(ART.backFlipper, -16, 22, -35, true)
    const backRight = flipper(ART.backFlipper, 16, 22, 35, false)
    const head = this.add.image(0, -42, this.atlas, ART.head)
    const shadow = this.add
      .image(8, 12, this.atlas, KIT.shadow)
      .setDisplaySize(96, 112)
      .setAlpha(0.8)
    const shell = this.add
      .image(0, 0, this.atlas, ART.shell)
      .setOrigin(SHELL_ORIGIN.x, SHELL_ORIGIN.y)

    // Gentle paddling and a bobbing head; a handful of looping tweens is cheap. Still with
    // reduced motion.
    if (!this.calm) {
      for (const [part, swing] of [
        [frontLeft, -22],
        [frontRight, 22],
        [backLeft, 14],
        [backRight, -14],
      ] as const) {
        this.tweens.add({
          targets: part,
          angle: part.angle + swing,
          duration: 650,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      }
      this.tweens.add({
        targets: head,
        y: head.y - 2,
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }

    const turtle = this.add
      .container(this.laneX(0), TURTLE_Y, [
        shadow,
        frontLeft,
        frontRight,
        backLeft,
        backRight,
        head,
        shell,
      ])
      .setDepth(4)

    // A trail of small bubbles behind the tail (none with reduced motion).
    if (!this.calm) {
      this.wake = this.add
        .particles(0, 0, this.atlas, {
          frame: KIT.bubble,
          frequency: 150,
          lifespan: 1300,
          speedY: { min: 50, max: 90 },
          speedX: { min: -14, max: 14 },
          scale: { start: 0.32, end: 0.12 },
          alpha: { start: 0.75, end: 0 },
          maxAliveParticles: 12,
        })
        .setDepth(3.5)
      this.wake.startFollow(turtle, 0, 44)
    }
    return turtle
  }

  /** A small turtle for the HUD's lives, in the player's shell. */
  private lifeIcon(x: number, y: number): GameObjects.Container {
    return this.add
      .container(x, y, [
        this.add
          .image(-6, -6, this.atlas, ART.frontFlipper)
          .setOrigin(0.9, 0.5)
          .setFlipX(true)
          .setAngle(30),
        this.add.image(6, -6, this.atlas, ART.frontFlipper).setOrigin(0.1, 0.5).setAngle(-30),
        this.add.image(0, -36, this.atlas, ART.head),
        this.add.image(0, 0, this.atlas, ART.shell).setOrigin(SHELL_ORIGIN.x, SHELL_ORIGIN.y),
      ])
      .setScale(0.34)
      .setDepth(6)
  }

  private createSwirl() {
    for (let i = 0; i < SWIRL_COUNT; i++) {
      this.swirl.push(
        this.add
          .image(0, 0, this.atlas, KIT.bubble)
          .setScale(0.36 + (i % 3) * 0.13)
          .setDepth(5)
          .setVisible(false),
      )
    }
  }

  private showSwirl(on: boolean) {
    this.swirlOn = on
    this.tweens.killTweensOf(this.swirl)
    if (!on) {
      for (const bubble of this.swirl) bubble.setVisible(false)
      return
    }
    for (const bubble of this.swirl) bubble.setVisible(true).setAlpha(0)
    this.tweens.add({ targets: this.swirl, alpha: 1, duration: 300 })
  }

  private createPromptAndHud() {
    this.promptShadow = this.add
      .nineslice(
        WIDTH / 2,
        0,
        this.atlas,
        KIT.cardShadow,
        760,
        100,
        CARD_SHADOW_SLICE,
        CARD_SHADOW_SLICE,
        CARD_SHADOW_SLICE,
        CARD_SHADOW_SLICE,
      )
      .setOrigin(0.5, 0)
      .setDepth(6)
    this.promptPanel = this.add
      .rectangle(WIDTH / 2, 0, 760, 100, COLOR.white)
      .setOrigin(0.5, 0)
      .setRounded(24)
      .setStrokeStyle(3, COLOR.teal)
      .setDepth(6)
    this.promptText = this.add
      .text(WIDTH / 2, 0, '', {
        fontFamily: gameFont(),
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 712 },
      })
      .setOrigin(0.5, 0)
      .setDepth(6)

    // A see-through bar with a bright top edge, so the reef shows through a little.
    this.add.rectangle(0, FIELD_BOTTOM, WIDTH, HUD_HEIGHT, COLOR.navy, 0.9).setOrigin(0).setDepth(6)
    this.add.rectangle(0, FIELD_BOTTOM, WIDTH, 2, COLOR.teal, 0.8).setOrigin(0).setDepth(6)
    const hudStyle = {
      fontFamily: gameFont(),
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#ffffff',
    }
    this.progressText = this.add
      .text(24, HEIGHT - HUD_HEIGHT / 2, '', hudStyle)
      .setOrigin(0, 0.5)
      .setDepth(6)
    this.scorePill = this.add
      .rectangle(WIDTH - 12, HEIGHT - HUD_HEIGHT / 2, 100, 40, COLOR.white, 0.12)
      .setOrigin(1, 0.5)
      .setRounded(20)
      .setDepth(6)
    this.scoreText = this.add
      .text(WIDTH - 28, HEIGHT - HUD_HEIGHT / 2, '', hudStyle)
      .setOrigin(1, 0.5)
      .setDepth(6)

    for (let i = 0; i < STREAK_MAX; i++) {
      this.streakBubbles.push(
        this.add
          .image(
            345 + (i - (STREAK_MAX - 1) / 2) * 28,
            HEIGHT - HUD_HEIGHT / 2,
            this.atlas,
            KIT.bubble,
          )
          .setScale(STREAK_SCALE)
          .setDepth(6),
      )
    }
    this.updateStreak()

    // One little turtle per life, just left of the points.
    for (let i = 0; i < (this.options.lives ?? 0); i++) {
      this.lifeIcons.push(this.lifeIcon(WIDTH - 230 - i * 34, HEIGHT - HUD_HEIGHT / 2 + 2))
    }

    this.bannerPill = this.add
      .rectangle(0, 0, 10, 10, COLOR.navy, 0.92)
      .setRounded(36)
      .setStrokeStyle(3, COLOR.teal)
    this.bannerText = this.add
      .text(0, 0, '', {
        fontFamily: gameFont(),
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    this.banner = this.add
      .container(WIDTH / 2, TURTLE_Y, [this.bannerPill, this.bannerText])
      .setDepth(7)
      .setVisible(false)

    // Our own notice rather than createNotice(): text here stays at least 28px.
    this.noticeText = this.add
      .text(WIDTH / 2, TURTLE_Y - 110, '', {
        fontFamily: gameFont(),
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#062c55',
        backgroundColor: '#fff3d6',
        align: 'center',
        padding: { x: 18, y: 10 },
        wordWrap: { width: 740 },
      })
      .setOrigin(0.5)
      .setDepth(8)
      .setVisible(false)
  }

  /** Shows "Ready?" or "Go!" in the banner's pill, popping it in unless motion is reduced. */
  private setBanner(text: string) {
    this.bannerText.setText(text)
    this.bannerPill.setSize(this.bannerText.width + 64, this.bannerText.height + 20)
    if (this.calm) return
    this.banner.setScale(0.85)
    this.tweens.add({ targets: this.banner, scale: 1, duration: 180, ease: 'Back.easeOut' })
  }

  /** Shows the prompt, growing the panel for long prompts, and returns where the lanes start. */
  private layoutPrompt(prompt: string): number {
    this.promptText.setFontSize(34).setText(prompt)
    if (this.promptText.height > 130) this.promptText.setFontSize(30)
    const height = Math.max(96, this.promptText.height + 28)
    this.promptPanel.setPosition(WIDTH / 2, 10).setSize(760, height)
    this.promptShadow
      .setPosition(WIDTH / 2, 10 - CARD_SHADOW_SPREAD + 6)
      .setSize(760 + CARD_SHADOW_SPREAD * 2, height + CARD_SHADOW_SPREAD * 2)
    this.promptText.setY(10 + (height - this.promptText.height) / 2)
    return 10 + height + 8
  }

  // Lanes and input ----------------------------------------------------------

  private laneWidth(): number {
    return WIDTH / this.laneCount
  }

  private laneX(index: number): number {
    return (index + 0.5) * this.laneWidth()
  }

  private setUpInput() {
    const keyboard = this.input.keyboard
    if (keyboard) {
      keyboard.addCapture('LEFT,RIGHT,UP')
      keyboard.on('keydown', (event: KeyboardEvent) => this.handleKey(event))
    }
    this.input.on('pointerup', (pointer: Input.Pointer) => this.handlePointer(pointer))
  }

  private handleKey(event: KeyboardEvent) {
    if (event.repeat) return
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.steerTo(this.lane - 1)
        return
      case 'ArrowRight':
      case 'KeyD':
        this.steerTo(this.lane + 1)
        return
      case 'ArrowUp':
      case 'KeyW':
        this.swimNow()
        return
    }
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)
    if (digit) this.steerTo(Number(digit[1]) - 1)
  }

  private handlePointer(pointer: Input.Pointer) {
    const dx = pointer.upX - pointer.downX
    const dy = pointer.upY - pointer.downY
    if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy)) {
      this.steerTo(this.lane + Math.sign(dx))
    } else if (dy <= -SWIPE_DISTANCE && -dy > Math.abs(dx)) {
      this.swimNow()
    } else if (pointer.upY >= this.fieldTop && pointer.upY < FIELD_BOTTOM) {
      this.steerTo(Math.floor(pointer.upX / this.laneWidth()))
    }
  }

  private canSteer(): boolean {
    return this.phase === 'ready' || this.phase === 'approach'
  }

  /** Moves the turtle to a lane. Out-of-range lanes (e.g. key 4 with 3 choices) are ignored. */
  private steerTo(index: number) {
    if (!this.canSteer() || index < 0 || index >= this.laneCount || index === this.lane) return
    const direction = Math.sign(index - this.lane)
    this.lane = index
    this.highlightLane()
    this.swimTo(index, direction * 14)
  }

  private swimTo(index: number, tilt = 0) {
    this.tweens.killTweensOf(this.turtle)
    this.turtle.setAngle(tilt).setAlpha(1)
    this.tweens.add({
      targets: this.turtle,
      x: this.laneX(index),
      angle: 0,
      duration: 220,
      ease: 'Sine.easeOut',
    })
  }

  // Gates ----------------------------------------------------------------------

  /** One raised coral-framed card per choice, with swaying kelp posts between lanes. */
  private buildGate(question: PlayableQuestion): Gate {
    const laneWidth = this.laneWidth()
    const cardWidth = laneWidth - 28
    const texts = question.choices.map((choice) =>
      this.add
        .text(0, 0, choice, {
          fontFamily: gameFont(),
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#062c55',
          align: 'center',
          wordWrap: { width: cardWidth - 20, useAdvancedWrap: true },
        })
        .setOrigin(0.5),
    )
    // Long choices in narrow lanes drop to the 28px minimum before the gate grows.
    if (texts.some((t) => t.height > 120)) for (const t of texts) t.setFontSize(28)
    const height = Math.max(84, ...texts.map((t) => t.height + 28))

    const kelp = Array.from({ length: this.laneCount + 1 }, (_, i) =>
      this.add
        .image(PMath.Clamp(i * laneWidth, 10, WIDTH - 10), 0, this.atlas, ART.kelp)
        .setDisplaySize(36, height + 48),
    )
    if (!this.calm) {
      kelp.forEach((post, i) =>
        this.tweens.add({
          targets: post,
          angle: { from: -3, to: 3 },
          duration: 1400 + i * 130,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        }),
      )
    }

    const lanes = texts.map((text, index): Lane => {
      const frameWidth = cardWidth + 14
      const frameHeight = height + 14
      const shadow = this.add
        .nineslice(
          0,
          8,
          this.atlas,
          KIT.cardShadow,
          frameWidth + CARD_SHADOW_SPREAD * 2,
          frameHeight + CARD_SHADOW_SPREAD * 2,
          CARD_SHADOW_SLICE,
          CARD_SHADOW_SLICE,
          CARD_SHADOW_SLICE,
          CARD_SHADOW_SLICE,
        )
        .setAlpha(0.8)
      const lip = this.add.rectangle(0, 5, frameWidth, frameHeight, COLOR.coralLip).setRounded(22)
      const frame = this.add.rectangle(0, 0, frameWidth, frameHeight, COLOR.coral).setRounded(22)
      const card = this.add.rectangle(0, 0, cardWidth, height, COLOR.white).setRounded(16)
      const badgeX = -cardWidth / 2 + 4
      const badgeY = -height / 2 + 2
      const badge = this.add.circle(badgeX, badgeY, 19, COLOR.navy).setStrokeStyle(3, COLOR.white)
      const digit = this.add
        .text(badgeX, badgeY, String(index + 1), {
          fontFamily: gameFont(),
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
      text.setPosition(0, 0)
      const container = this.add.container(this.laneX(index), 0, [
        shadow,
        lip,
        frame,
        card,
        text,
        badge,
        digit,
      ])
      return { index, container, lip, frame, card, text, badge, digit }
    })

    const endY = GATE_STOP - height / 2
    // Normally just under the prompt. A very long prompt and very long choices can leave
    // little room, so keep some distance to travel (the prompt panel draws on top).
    const startY = Math.min(this.fieldTop + height / 2 + 26, endY - 80)
    const container = this.add
      .container(0, startY, [...kelp, ...lanes.map((lane) => lane.container)])
      .setDepth(3)
    return { container, lanes, kelp, height, startY, endY }
  }

  private clearGate() {
    if (!this.gate) return
    this.tweens.killTweensOf(this.gate.container)
    this.tweens.killTweensOf(this.gate.kelp)
    this.gate.container.destroy()
    this.gate = null
  }

  // Question flow (QuestionScene hooks) -------------------------------------------------

  /**
   * Shows the current question's gate. The first gate starts in a middle lane; later ones
   * keep the turtle in whichever lane it's already in, so the swim is continuous.
   */
  protected renderQuestion(question: PlayableQuestion): Lane[] {
    const first = this.gateNumber === 0
    const turtleX = this.turtle.x
    this.laneCount = question.choices.length
    this.fieldTop = this.layoutPrompt(question.prompt)
    this.clearPickups()
    this.pearlText.setY(this.fieldTop + 8)
    this.lane = first
      ? Math.floor((this.laneCount - 1) / 2)
      : PMath.Clamp(Math.floor(turtleX / this.laneWidth()), 0, this.laneCount - 1)
    this.layoutLanes()
    this.swimTo(this.lane)

    this.clearGate()
    this.gate = this.buildGate(question)
    this.gateNumber++
    this.updateHud()
    return this.gate.lanes
  }

  /**
   * The first gate waits under "Ready?" so slow readers can read first. Later gates start
   * moving at once and take the reading time longer to arrive, so there is no stop.
   */
  protected beginQuestion() {
    this.locked = false
    const distance = this.gate ? this.gate.endY - this.gate.startY : 0
    if (this.gateNumber === 1) {
      this.swimSpeed = (distance * 1000) / APPROACH_MS
      this.startReady()
    } else {
      this.swimSpeed = (distance * 1000) / (this.readingTime() + APPROACH_MS)
      this.startApproach(this.readingTime())
    }
  }

  /** The first gate waits this long under "Ready?"; later gates take this much longer to arrive. */
  private readingTime(): number {
    return readingMs(this.currentQuestion())
  }

  /**
   * The gate swims toward the turtle. The speed bonus counts from here, or after
   * `readingMs` for a gate that started moving without a "Ready?" pause, so reading
   * time is always free.
   */
  private startApproach(readingMs = 0) {
    this.noticeText.setVisible(false)
    this.readyTimer?.remove()
    this.readyTimer = this.time.delayedCall(readingMs, () => {
      this.readyTimer = null
      this.startClock()
    })
    this.tweens.killTweensOf(this.world)
    this.tweens.add({ targets: this.world, speed: 1, duration: 400 })
    this.phase = 'approach'
  }

  /** Holds the gate still under "Ready?" so slow readers can read first. Steering is allowed. */
  private startReady() {
    this.phase = 'ready'
    this.locked = false
    this.tweens.killTweensOf(this.world)
    this.world.speed = 0.25
    this.tweens.killTweensOf(this.banner)
    this.banner.setAlpha(1).setVisible(true)
    this.setBanner('Ready?')
    this.readyTimer?.remove()
    this.readyTimer = this.time.delayedCall(this.readingTime(), () => {
      this.setBanner('Go!')
      this.readyTimer = this.time.delayedCall(GO_MS, () => {
        this.tweens.add({ targets: this.banner, alpha: 0, duration: 250 })
        this.startApproach()
      })
    })
  }

  /** Answers now with the current lane instead of waiting for the gate. Optional, never required. */
  private swimNow() {
    const gate = this.gate
    if (!gate || !this.canSteer()) return
    // Going before the clock starts (still reading) counts as instant.
    this.answerMs = this.elapsedMs()
    this.phase = 'dash'
    this.readyTimer?.remove()
    this.readyTimer = null
    this.noticeText.setVisible(false)
    this.tweens.killTweensOf(this.banner)
    this.banner.setVisible(false)
    this.tweens.killTweensOf(this.world)
    this.tweens.add({ targets: this.world, speed: 2, duration: DASH_MS })
    this.tweens.add({
      targets: gate.container,
      y: gate.endY,
      duration: DASH_MS,
      ease: 'Quad.easeIn',
      onComplete: () => this.arrive(),
    })
  }

  /** The gate reached the turtle: the lane it's in is the answer. */
  private arrive() {
    if (this.phase === 'approach') this.answerMs = this.elapsedMs()
    const lane = this.choices[this.lane]
    if (lane) this.submit(lane, this.answerMs)
  }

  /**
   * While an answer is graded the reef drifts to a near-stop and bubbles swirl round the
   * turtle; `null` (result or failure) stops that.
   */
  protected dim(chosen: Lane | null) {
    this.focusLane(chosen ? chosen.index : null)
    if (chosen) {
      this.phase = 'waiting'
      this.tweens.add({ targets: this.world, speed: 0.05, duration: 500, ease: 'Quad.easeOut' })
      this.showSwirl(true)
    } else {
      this.phase = 'feedback'
      this.showSwirl(false)
    }
  }

  /** Dims every gate card except `index`, or none when `index` is null. */
  private focusLane(index: number | null) {
    for (const lane of this.gate?.lanes ?? []) {
      lane.container.setAlpha(index === null || lane.index === index ? 1 : 0.55)
    }
  }

  /**
   * Normally the lane the turtle was in. After a retry the server may have graded an
   * earlier answer that did reach it, so the turtle swims to the choice it recorded.
   */
  private followChoice(lane: Lane) {
    if (lane.index === this.lane) return
    this.lane = lane.index
    this.highlightLane()
    this.swimTo(lane.index)
  }

  protected onCorrect(lane: Lane, result: AnswerResult, plan: EffectPlan) {
    this.followChoice(lane)
    this.markLane(lane, true)
    this.streak = Math.min(this.streak + 1, STREAK_MAX)
    // The turtle squashes and bubbles burst; the points pop up beside it, clear of the card
    // text just above, and stay on screen in the rightmost lane.
    const { x, y } = this.turtle
    this.juice.play(plan, { x, y, target: this.turtle })
    this.juice.play(
      { ...plan, squash: null, particles: null },
      { x: Math.min(x + 76, WIDTH - 50), y, popup: `+${result.points}` },
    )
  }

  protected onWrong(lane: Lane, plan: EffectPlan) {
    this.followChoice(lane)
    this.markLane(lane, false)
    // Matches the server: a wrong answer resets the streak bonus.
    this.streak = 0
    this.juice.play(plan, { x: lane.container.x, y: lane.container.y, target: lane.container })
  }

  protected revealCorrect(lane: Lane, plan: EffectPlan) {
    this.markLane(lane, true)
    this.juice.play(plan, { x: lane.container.x, y: lane.container.y, target: lane.container })
  }

  protected afterResult(result: AnswerResult) {
    // The base class has already used up a life for a wrong answer.
    if (!result.isCorrect && !result.shielded && this.livesLeft !== null) {
      this.fadeLife(this.livesLeft)
    }
    this.updateStreak()
  }

  /** Fills a lane's card green or red, with white text for contrast and a ✓ or ✗ badge. */
  private markLane(lane: Lane, right: boolean) {
    const color = right ? COLOR.right : COLOR.wrong
    lane.card.setFillStyle(color)
    lane.lip.setFillStyle(right ? COLOR.rightLip : COLOR.wrongLip)
    lane.frame.setFillStyle(color).setStrokeStyle(4, COLOR.white)
    lane.text.setColor('#ffffff')
    lane.badge.setFillStyle(COLOR.white).setStrokeStyle(3, color)
    const mark = right ? '✓' : '✗' // taste-skill-ignore: text marks in the game font
    lane.digit.setText(mark).setColor(right ? '#1e8449' : '#c0392b')
  }

  private fadeLife(index: number) {
    const icon = this.lifeIcons[index]
    if (!icon) return
    if (this.calm) {
      icon.setAlpha(0.25)
      return
    }
    this.tweens.add({
      targets: icon,
      scale: 1.5,
      duration: 140,
      yoyo: true,
      onComplete: () => icon.setAlpha(0.25),
    })
  }

  private updateStreak() {
    this.streakBubbles.forEach((bubble, i) => {
      const full = i < this.streak
      const filling = full && bubble.frame.name !== ART.bubbleFull
      bubble.setFrame(full ? ART.bubbleFull : KIT.bubble)
      // A newly filled bubble pops in.
      if (filling && !this.calm) {
        this.tweens.add({
          targets: bubble,
          scale: { from: STREAK_SCALE * 1.5, to: STREAK_SCALE },
          duration: 260,
          ease: 'Back.easeOut',
        })
      }
    })
  }

  /** After the feedback, the reef speeds back up and carries the gate past the turtle. */
  protected advance(result: AnswerResult, next: () => void) {
    this.time.delayedCall(result.isCorrect ? 900 : 1700, () => {
      const gate = this.gate
      if (!gate) return next()
      this.tweens.add({ targets: this.world, speed: 1.6, duration: 300 })
      this.tweens.add({
        targets: gate.container,
        y: FIELD_BOTTOM + gate.height / 2 + 40,
        alpha: 0,
        duration: 900,
        ease: 'Quad.easeIn',
        onComplete: next,
      })
    })
  }

  /** After a failed save: back the same gate up and replay it from the "Ready?" beat. */
  protected retry() {
    // The base class has set the "Oops" message; put it in the open water between the
    // gate's stop and where it will reappear.
    const y = this.gate ? this.gate.startY + this.gate.height / 2 + 64 : TURTLE_Y - 110
    this.noticeText.setY(Math.min(y, TURTLE_Y - 110))
    this.time.delayedCall(1600, () => {
      const gate = this.gate
      if (!gate) return
      this.tweens.add({
        targets: gate.container,
        y: gate.startY,
        duration: 600,
        ease: 'Sine.easeInOut',
        onComplete: () => this.startReady(),
      })
    })
  }

  protected updateHud() {
    // Endless games are one seamless swim: count gates instead of showing rounds.
    this.progressText.setText(
      this.options.endless
        ? `Gate ${this.gateNumber}`
        : `Question ${this.current + 1} of ${this.questions.length}`,
    )
    this.scoreText.setText(`${this.points} pts`)
    this.scorePill.setSize(this.scoreText.width + 32, 40)
  }

  protected showFinish(_total: number, reason: FinishReason) {
    this.phase = 'done'
    this.readyTimer?.remove()
    this.clearGate()
    this.tweens.add({ targets: this.world, speed: 0.25, duration: 600 })
    this.clearPickups()
    const line = pearlLine(this.pearls)
    this.layoutPrompt(reason === 'complete' ? `Level complete! ${line}.` : `Out of lives! ${line}.`)
    this.progressText.setText('All done!')

    // Clear the lanes and let the turtle do a happy loop in the middle.
    for (const strip of this.laneStrips) strip.setVisible(false)
    this.laneLines.clear()
    this.tweens.killTweensOf(this.turtle)
    this.tweens.add({
      targets: this.turtle,
      x: WIDTH / 2,
      duration: this.calm ? 150 : 500,
      ease: 'Sine.easeInOut',
    })
    if (!this.calm) this.tweens.add({ targets: this.turtle, angle: 360, duration: 900, delay: 400 })

    // Points, stars, and "New best!" are on the end screen (React, game-design §7).
  }
}
