import { Math as PMath, Scene, Scenes } from 'phaser'
import type { GameObjects, Input, Time } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { createQuestionClock } from '@/games/shared/questionClock'
import { playSound } from '@/games/sound'
import type { AnswerResult, GameOptions, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

const WIDTH = 800
const HEIGHT = 600
const HUD_HEIGHT = 56
const FIELD_BOTTOM = HEIGHT - HUD_HEIGHT
const TURTLE_Y = FIELD_BOTTOM - 56
/** Gates stop with their bottom edge here, just in front of the turtle's nose. */
const GATE_STOP = TURTLE_Y - 50
const MAX_LANES = 4
const DECOR_COUNT = 10
/** How long a gate takes to reach the turtle once it starts moving. */
const APPROACH_MS = 7000
/**
 * Reading time: a base plus a little per character. The first gate holds still under
 * "Ready?" for this long; later gates keep moving and take this much longer to arrive.
 */
const READY_BASE_MS = 1800
const READY_PER_CHAR_MS = 12
const READY_MAX_MS = 4500
const GO_MS = 600
/** How long the gate takes to rush in after an early submit. */
const DASH_MS = 300
/** Bubbles that circle the turtle while an answer is being graded. */
const SWIRL_COUNT = 10
/** Bubbles in the HUD streak meter; the server adds +500 points per streak step, up to 4 steps. */
const STREAK_MAX = 5
/** A drag at least this far sideways counts as a swipe rather than a tap. */
const SWIPE_DISTANCE = 40
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif'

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
  kelp: 0x2f8f4e,
  coral: 0xff7f6e,
  right: 0x1e8449,
  wrong: 0xc0392b,
}

/**
 * ready: the gate waits at the top while the player reads (first gate, and after a failed save).
 * approach: the gate swims toward the turtle.
 * dash: the player chose to go now (↑ or swipe up) and the gate rushes in.
 * waiting: the answer is with React for grading.
 * feedback: showing right or wrong (or "Oops" after a failed save), then moving on.
 */
type Phase = 'ready' | 'approach' | 'dash' | 'waiting' | 'feedback' | 'done'

type GateLane = {
  frame: GameObjects.Rectangle
  card: GameObjects.Rectangle
  text: GameObjects.Text
  badge: GameObjects.Arc
  /** The lane number, swapped for ✓ or ✗ so feedback doesn't rely on colour alone. */
  digit: GameObjects.Text
}

type Gate = {
  container: GameObjects.Container
  lanes: GateLane[]
  /** Card height; the gate's y is the middle of its cards. */
  height: number
  startY: number
  endY: number
}

export type ReefRunnerData = {
  questionSet: PlayableQuestionSet
  /** The timer is ignored: the gates set the pace. */
  options: GameOptions
}

/**
 * Multiple-choice "reef runner": a sea turtle swims up a reef with one lane per choice.
 * The scene never knows the answers: the chosen lane is emitted as an `answer` event and
 * the scene stays locked until React replies with `answer-result` (or `answer-failed`).
 * Reports progress and the final result on the EventBus, like TargetShootScene.
 *
 * Points come from the server's result. With lives, each wrong answer uses one and the
 * game ends when they run out. Endless games reshuffle the questions into a new round
 * after the last one; otherwise the game ends with "Level complete!".
 */
export class ReefRunnerScene extends Scene {
  static readonly KEY = 'ReefRunnerScene'

  private questions: PlayableQuestion[] = []
  private options: GameOptions = {
    timeLimitSeconds: null,
    speedBonus: false,
    lives: null,
    endless: false,
    bestPoints: null,
  }
  /** Times each gate for the speed bonus, once its reading time is over. Never shows a timer bar. */
  private clock!: ReturnType<typeof createQuestionClock>
  private clockRunning = false
  /** How long the player took, fixed when they answer (on arrival or on ↑). */
  private answerMs = 0
  /** Question indexes in the order this round asks them. */
  private order: number[] = []
  /** Position in `order`. */
  private current = 0
  private round = 0
  private answered = 0
  private score = 0
  private points = 0
  /** Null when lives are off. */
  private livesLeft: number | null = null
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

  private floor!: GameObjects.TileSprite
  private decor: GameObjects.Container[] = []
  private laneStrips: GameObjects.Rectangle[] = []
  private laneLines!: GameObjects.Graphics
  private turtle!: GameObjects.Container
  private promptPanel!: GameObjects.Rectangle
  private promptText!: GameObjects.Text
  private progressText!: GameObjects.Text
  private scoreText!: GameObjects.Text
  private banner!: GameObjects.Text
  private noticeText!: GameObjects.Text
  private swirl: GameObjects.Arc[] = []
  private streakBubbles: GameObjects.Arc[] = []
  private lifeIcons: GameObjects.Text[] = []

  constructor() {
    super(ReefRunnerScene.KEY)
  }

  init(data: ReefRunnerData) {
    this.questions = data.questionSet.questions
    this.options = data.options
    this.clockRunning = false
    this.order = this.questions.map((_, i) => i)
    this.current = 0
    this.round = 0
    this.answered = 0
    this.score = 0
    this.points = 0
    this.livesLeft = this.options.lives ?? null
    this.phase = 'ready'
    this.lane = 0
    this.world = { speed: 1 }
    this.gate = null
    this.readyTimer = null
    this.swirlOn = false
    this.streak = 0
    this.decor = []
    this.laneStrips = []
    this.swirl = []
    this.streakBubbles = []
    this.lifeIcons = []
  }

  create() {
    this.clock = createQuestionClock(this, null)
    this.drawReef()
    this.createLanes()
    this.turtle = this.createTurtle()
    this.createSwirl()
    this.createPromptAndHud()

    const offResult = onGameEvent('answer-result', (result) => this.handleResult(result))
    const offFailed = onGameEvent('answer-failed', ({ questionId }) =>
      this.handleFailed(questionId),
    )
    const unsubscribe = () => {
      offResult()
      offFailed()
    }
    this.events.once(Scenes.Events.SHUTDOWN, unsubscribe)
    this.events.once(Scenes.Events.DESTROY, unsubscribe)

    this.setUpInput()
    this.showQuestion()
    emitGameEvent('current-scene-ready', this)
  }

  update(time: number, delta: number) {
    const dy = (this.swimSpeed * this.world.speed * delta) / 1000
    this.floor.tilePositionY -= dy
    // Recycle decorations that scroll off the bottom back to the top.
    for (const item of this.decor) {
      item.y += dy
      if (item.y > FIELD_BOTTOM + 40) {
        item.y -= FIELD_BOTTOM + 80
        item.x = PMath.Between(30, WIDTH - 30)
      }
    }

    const gate = this.gate
    if (gate && this.phase === 'approach') {
      gate.container.y = Math.min(gate.container.y + dy, gate.endY)
      if (gate.container.y >= gate.endY) this.arrive()
    }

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

  // Scenery ------------------------------------------------------------------

  private drawReef() {
    // One small generated texture, tiled and scrolled, for the sea floor.
    const g = this.make.graphics({}, false)
    g.fillStyle(COLOR.floor).fillRect(0, 0, 128, 128)
    g.lineStyle(3, COLOR.white, 0.12)
    g.strokeEllipse(36, 30, 48, 18).strokeEllipse(96, 84, 56, 20).strokeEllipse(20, 104, 30, 12)
    g.fillStyle(COLOR.white, 0.08).fillCircle(80, 24, 6).fillCircle(48, 76, 4)
    g.generateTexture('reef-floor', 128, 128)
    g.destroy()
    this.floor = this.add.tileSprite(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 'reef-floor')

    // A fixed pool of rocks, starfish, and coral tufts that wrap around as the reef scrolls.
    for (let i = 0; i < DECOR_COUNT; i++) {
      const y = (i * (FIELD_BOTTOM + 80)) / DECOR_COUNT - 40
      const parts =
        i % 3 === 0
          ? [this.add.star(0, 0, 5, 6, 14, 0xffa94d)]
          : i % 3 === 1
            ? [this.add.ellipse(0, 0, 34, 22, 0x6b8794), this.add.ellipse(14, 8, 18, 12, 0x5a7380)]
            : [
                this.add.circle(-8, 0, 9, 0xff7f6e),
                this.add.circle(7, -6, 8, 0xff9a8a),
                this.add.circle(6, 8, 7, 0xff7f6e),
              ]
      this.decor.push(this.add.container(PMath.Between(30, WIDTH - 30), y, parts).setAlpha(0.55))
    }

    // A few ambient bubbles drifting up.
    for (let i = 0; i < 6; i++) {
      const bubble = this.add
        .circle((i * 137 + 60) % WIDTH, FIELD_BOTTOM, 4 + (i % 3) * 2, COLOR.white, 0.2)
        .setStrokeStyle(2, COLOR.white, 0.5)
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

  private createLanes() {
    for (let i = 0; i < MAX_LANES; i++) {
      this.laneStrips.push(this.add.rectangle(0, 0, 10, 10, COLOR.white, 0).setOrigin(0))
    }
    this.laneLines = this.add.graphics()
  }

  /** Sizes the lanes for the current question's choice count and prompt height. */
  private layoutLanes() {
    const width = this.laneWidth()
    this.laneLines.clear().lineStyle(4, COLOR.white, 0.35)
    for (let i = 0; i < MAX_LANES; i++) {
      const visible = i < this.laneCount
      this.laneStrips[i]
        .setVisible(visible)
        .setPosition(i * width, this.fieldTop)
        .setSize(width, FIELD_BOTTOM - this.fieldTop)
      if (visible && i > 0) {
        // Dashed divider between lanes.
        for (let y = this.fieldTop + 8; y < FIELD_BOTTOM; y += 28) {
          this.laneLines.lineBetween(i * width, y, i * width, Math.min(y + 14, FIELD_BOTTOM))
        }
      }
    }
    this.highlightLane()
  }

  private highlightLane() {
    this.laneStrips.forEach((strip, i) =>
      strip.setFillStyle(COLOR.white, i === this.lane ? 0.16 : 0),
    )
  }

  private createTurtle(): GameObjects.Container {
    const flipper = (x: number, y: number, w: number, h: number, angle: number) =>
      this.add.ellipse(x, y, w, h, COLOR.flipper).setAngle(angle)
    const frontLeft = flipper(-30, -12, 34, 14, -30)
    const frontRight = flipper(30, -12, 34, 14, 30)
    const backLeft = flipper(-20, 26, 20, 11, 35)
    const backRight = flipper(20, 26, 20, 11, -35)
    const tail = this.add.triangle(0, 38, -6, 0, 6, 0, 0, 12, COLOR.flipper)
    const head = this.add.circle(0, -40, 13, COLOR.skin)
    const eyes = [
      this.add.circle(-5, -45, 2.5, COLOR.navy),
      this.add.circle(5, -45, 2.5, COLOR.navy),
    ]
    const shell = this.add.ellipse(0, 0, 54, 66, COLOR.shell).setStrokeStyle(3, COLOR.shellEdge)
    const pattern = [
      this.add.ellipse(0, 0, 26, 32, COLOR.shellInner),
      this.add.circle(-14, -16, 6, COLOR.shellInner),
      this.add.circle(14, -16, 6, COLOR.shellInner),
      this.add.circle(-14, 16, 6, COLOR.shellInner),
      this.add.circle(14, 16, 6, COLOR.shellInner),
    ]

    // Gentle paddling; a handful of looping tweens is cheap.
    for (const [part, swing] of [
      [frontLeft, 22],
      [frontRight, -22],
      [backLeft, -14],
      [backRight, 14],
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

    return this.add
      .container(this.laneX(0), TURTLE_Y, [
        frontLeft,
        frontRight,
        backLeft,
        backRight,
        tail,
        head,
        ...eyes,
        shell,
        ...pattern,
      ])
      .setDepth(4)
  }

  private createSwirl() {
    for (let i = 0; i < SWIRL_COUNT; i++) {
      this.swirl.push(
        this.add
          .circle(0, 0, 5 + (i % 3) * 2, COLOR.white, 0.3)
          .setStrokeStyle(2, COLOR.white, 0.9)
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
    this.promptPanel = this.add
      .rectangle(WIDTH / 2, 0, 760, 100, COLOR.white)
      .setOrigin(0.5, 0)
      .setRounded(24)
      .setStrokeStyle(5, COLOR.teal)
      .setDepth(6)
    this.promptText = this.add
      .text(WIDTH / 2, 0, '', {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 712 },
      })
      .setOrigin(0.5, 0)
      .setDepth(6)

    this.add.rectangle(0, FIELD_BOTTOM, WIDTH, HUD_HEIGHT, COLOR.navy).setOrigin(0).setDepth(6)
    const hudStyle = { fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#ffffff' }
    this.progressText = this.add
      .text(24, HEIGHT - HUD_HEIGHT / 2, '', hudStyle)
      .setOrigin(0, 0.5)
      .setDepth(6)
    this.scoreText = this.add
      .text(WIDTH - 24, HEIGHT - HUD_HEIGHT / 2, '', hudStyle)
      .setOrigin(1, 0.5)
      .setDepth(6)

    for (let i = 0; i < STREAK_MAX; i++) {
      this.streakBubbles.push(
        this.add
          .circle(345 + (i - (STREAK_MAX - 1) / 2) * 28, HEIGHT - HUD_HEIGHT / 2, 10)
          .setStrokeStyle(3, COLOR.white, 0.8)
          .setDepth(6),
      )
    }
    this.updateStreak()

    // One little turtle per life, just left of the points.
    for (let i = 0; i < (this.options.lives ?? 0); i++) {
      this.lifeIcons.push(
        this.add
          .text(WIDTH - 230 - i * 34, HEIGHT - HUD_HEIGHT / 2, '🐢', { fontSize: '28px' })
          .setOrigin(0.5)
          .setDepth(6),
      )
    }

    this.banner = this.add
      .text(WIDTH / 2, TURTLE_Y, '', {
        fontFamily: FONT,
        fontSize: '48px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#062c55',
        padding: { x: 28, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(7)
      .setVisible(false)

    this.noticeText = this.add
      .text(WIDTH / 2, TURTLE_Y - 110, '', {
        fontFamily: FONT,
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

  /** Shows the prompt, growing the panel for long prompts, and returns where the lanes start. */
  private layoutPrompt(prompt: string): number {
    this.promptText.setFontSize(34).setText(prompt)
    if (this.promptText.height > 130) this.promptText.setFontSize(30)
    const height = Math.max(96, this.promptText.height + 28)
    this.promptPanel.setPosition(WIDTH / 2, 10).setSize(760, height)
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
    this.turtle.setAngle(tilt)
    this.tweens.add({
      targets: this.turtle,
      x: this.laneX(index),
      angle: 0,
      duration: 220,
      ease: 'Sine.easeOut',
    })
  }

  // Gates ----------------------------------------------------------------------

  /** One coral-framed card per choice, with kelp posts between lanes. */
  private buildGate(question: PlayableQuestion): Gate {
    const laneWidth = this.laneWidth()
    const cardWidth = laneWidth - 28
    const texts = question.choices.map((choice) =>
      this.add
        .text(0, 0, choice, {
          fontFamily: FONT,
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

    const kelp = this.add.graphics().lineStyle(10, COLOR.kelp)
    for (let i = 0; i <= this.laneCount; i++) {
      const x = PMath.Clamp(i * laneWidth, 6, WIDTH - 6)
      const top = -height / 2 - 22
      const bottom = height / 2 + 22
      kelp.beginPath().moveTo(x, top)
      for (let y = top; y <= bottom; y += 8) kelp.lineTo(x + Math.sin(y / 9) * 4, y)
      kelp.strokePath()
    }

    const parts: GameObjects.GameObject[] = [kelp]
    const lanes = texts.map((text, i) => {
      const x = this.laneX(i)
      const frame = this.add
        .rectangle(x, 0, cardWidth + 14, height + 14, COLOR.coral)
        .setRounded(22)
        .setStrokeStyle(3, COLOR.white)
      const card = this.add.rectangle(x, 0, cardWidth, height, COLOR.white).setRounded(16)
      const badgeX = x - cardWidth / 2 + 4
      const badgeY = -height / 2 + 2
      const badge = this.add.circle(badgeX, badgeY, 19, COLOR.navy).setStrokeStyle(3, COLOR.white)
      const digit = this.add
        .text(badgeX, badgeY, String(i + 1), {
          fontFamily: FONT,
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
      text.setPosition(x, 0)
      parts.push(frame, card, text, badge, digit)
      return { frame, card, text, badge, digit }
    })

    const endY = GATE_STOP - height / 2
    // Normally just under the prompt. A very long prompt and very long choices can leave
    // little room, so keep some distance to travel (the prompt panel draws on top).
    const startY = Math.min(this.fieldTop + height / 2 + 26, endY - 80)
    const container = this.add.container(0, startY, parts).setDepth(3)
    return { container, lanes, height, startY, endY }
  }

  private clearGate() {
    if (!this.gate) return
    this.tweens.killTweensOf(this.gate.container)
    this.gate.container.destroy()
    this.gate = null
  }

  // Question flow --------------------------------------------------------------

  private question(): PlayableQuestion {
    return this.questions[this.order[this.current]]
  }

  /**
   * Shows the current question's gate. The first gate starts with "Ready?"; after that
   * the swim is continuous: the turtle keeps its lane and the next gate starts moving
   * at once, slowly enough to leave the same reading time.
   */
  private showQuestion(continuing = false) {
    const question = this.question()
    const turtleX = this.turtle.x
    this.laneCount = question.choices.length
    this.fieldTop = this.layoutPrompt(question.prompt)
    this.lane = continuing
      ? // Whichever new lane the turtle is already in, if the lane count changed.
        PMath.Clamp(Math.floor(turtleX / this.laneWidth()), 0, this.laneCount - 1)
      : // Start in a middle lane so every choice is a short swim away.
        Math.floor((this.laneCount - 1) / 2)
    this.layoutLanes()
    this.swimTo(this.lane)
    this.updateHud()

    this.clearGate()
    this.gate = this.buildGate(question)
    const distance = this.gate.endY - this.gate.startY
    if (continuing) {
      this.swimSpeed = (distance * 1000) / (this.readingMs() + APPROACH_MS)
      if (this.round > 0 && this.current === 0) this.flashBanner(`Round ${this.round + 1}!`)
      this.startApproach(this.readingMs())
    } else {
      this.swimSpeed = (distance * 1000) / APPROACH_MS
      this.startReady()
    }
  }

  private readingMs(): number {
    const question = this.question()
    const chars = question.prompt.length + question.choices.join('').length
    return Math.min(READY_BASE_MS + chars * READY_PER_CHAR_MS, READY_MAX_MS)
  }

  /**
   * The gate swims toward the turtle. The speed bonus counts from here, or after
   * `readingMs` for a gate that started moving without a "Ready?" pause, so reading
   * time is always free.
   */
  private startApproach(readingMs = 0) {
    this.noticeText.setVisible(false)
    this.clock.stop()
    this.clockRunning = false
    this.readyTimer?.remove()
    this.readyTimer = this.time.delayedCall(readingMs, () => {
      this.readyTimer = null
      this.clock.start(() => {})
      this.clockRunning = true
    })
    this.tweens.killTweensOf(this.world)
    this.tweens.add({ targets: this.world, speed: 1, duration: 400 })
    this.phase = 'approach'
  }

  /** Shows a short message over the turtle without stopping the swim. */
  private flashBanner(text: string) {
    this.tweens.killTweensOf(this.banner)
    this.banner.setText(text).setAlpha(1).setVisible(true)
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 1200, duration: 300 })
  }

  /** Holds the gate still under "Ready?" so slow readers can read first. Steering is allowed. */
  private startReady() {
    const readMs = this.readingMs()

    this.phase = 'ready'
    this.tweens.killTweensOf(this.world)
    this.world.speed = 0.25
    this.tweens.killTweensOf(this.banner)
    this.banner.setText('Ready?').setAlpha(1).setVisible(true)
    this.clock.stop()
    this.clockRunning = false
    this.readyTimer?.remove()
    this.readyTimer = this.time.delayedCall(readMs, () => {
      this.banner.setText('Go!')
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
    this.answerMs = this.clockRunning ? this.clock.elapsedMs() : 0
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

  /** The gate reached the turtle: lock steering, send the lane as the answer, and wait. */
  private arrive() {
    if (this.phase === 'approach') this.answerMs = this.clockRunning ? this.clock.elapsedMs() : 0
    this.phase = 'waiting'
    playSound('click')
    this.focusLane(this.lane)
    // Mask the wait: the reef drifts to a near-stop while bubbles swirl round the turtle.
    this.tweens.add({ targets: this.world, speed: 0.05, duration: 500, ease: 'Quad.easeOut' })
    this.showSwirl(true)
    emitGameEvent('answer', {
      questionId: this.question().id,
      choiceIndex: this.lane,
      elapsedMs: this.answerMs,
      round: this.round,
    })
  }

  /** Dims every gate card except `index`, or none when `index` is null. */
  private focusLane(index: number | null) {
    this.gate?.lanes.forEach((lane, i) => {
      const alpha = index === null || i === index ? 1 : 0.55
      lane.frame.setAlpha(alpha)
      lane.card.setAlpha(alpha)
      lane.text.setAlpha(alpha)
    })
  }

  private isAwaiting(questionId: string): boolean {
    return this.phase === 'waiting' && this.question()?.id === questionId
  }

  private handleResult(result: AnswerResult) {
    if (!this.isAwaiting(result.questionId)) return
    this.phase = 'feedback'
    this.showSwirl(false)

    // Normally the lane the turtle was in. After a retry the server may have graded an
    // earlier answer that did reach it, so show feedback on the choice it actually recorded.
    const chosen = result.chosenIndex
    if (chosen !== this.lane && chosen >= 0 && chosen < this.laneCount) {
      this.lane = chosen
      this.highlightLane()
      this.swimTo(chosen)
    }
    this.focusLane(null)
    this.markLane(chosen, result.isCorrect)
    this.answered++
    this.points += result.points
    if (result.isCorrect) {
      this.score++
      this.streak = Math.min(this.streak + 1, STREAK_MAX)
      playSound('correct')
      this.celebrate(result.points)
    } else {
      // Matches the server: a wrong answer resets the streak bonus.
      this.streak = 0
      playSound('wrong')
      this.shakeLane(chosen)
      if (result.correctIndex !== null) this.markLane(result.correctIndex, true)
      this.loseLife()
    }
    this.updateStreak()
    this.updateHud()
    emitGameEvent('score-changed', {
      score: this.score,
      answered: this.answered,
      total: this.total(),
      points: this.points,
    })

    const outOfLives = this.livesLeft === 0
    this.time.delayedCall(result.isCorrect ? 900 : 1700, () =>
      this.swimThrough(() => (outOfLives ? this.finish('out-of-lives') : this.nextQuestion())),
    )
  }

  /** Fills a lane's card green or red, with white text for contrast and a ✓ or ✗ badge. */
  private markLane(index: number, right: boolean) {
    const lane = this.gate?.lanes[index]
    if (!lane) return
    const color = right ? COLOR.right : COLOR.wrong
    lane.card.setFillStyle(color)
    lane.frame.setFillStyle(color).setStrokeStyle(5, COLOR.white)
    lane.text.setColor('#ffffff')
    lane.badge.setFillStyle(COLOR.white).setStrokeStyle(3, color)
    lane.digit.setText(right ? '✓' : '✗').setColor(right ? '#1e8449' : '#c0392b')
  }

  private shakeLane(index: number) {
    const lane = this.gate?.lanes[index]
    if (!lane) return
    const parts = [lane.frame, lane.card, lane.text, lane.badge, lane.digit]
    this.tweens.add({ targets: parts, x: '+=8', duration: 50, yoyo: true, repeat: 4 })
  }

  /** The points earned, a little turtle hop, and the swirl bubbles burst outward. */
  private celebrate(points: number) {
    const { x, y } = this.turtle
    // Beside the turtle, clear of the card text just above it. Kept on screen in the
    // rightmost lane.
    this.floatText(Math.min(x + 76, WIDTH - 50), y, `+${points}`)
    this.tweens.add({ targets: this.turtle, scale: 1.18, duration: 160, yoyo: true })
    this.swirl.forEach((bubble, i) => {
      const angle = (i * Math.PI * 2) / SWIRL_COUNT
      bubble.setPosition(x, y).setAlpha(1).setVisible(true)
      this.tweens.add({
        targets: bubble,
        x: x + Math.cos(angle) * 90,
        y: y + Math.sin(angle) * 70,
        alpha: 0,
        duration: 600,
        ease: 'Quad.easeOut',
        onComplete: () => bubble.setVisible(false),
      })
    })
  }

  private floatText(x: number, y: number, message: string) {
    const text = this.add
      .text(x, y, message, {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#1e8449',
      })
      .setOrigin(0.5)
      .setStroke('#ffffff', 8)
      .setDepth(8)
    this.tweens.add({
      targets: text,
      y: y - 50,
      alpha: 0,
      duration: 800,
      onComplete: () => text.destroy(),
    })
  }

  private loseLife() {
    if (this.livesLeft === null || this.livesLeft === 0) return
    this.livesLeft--
    const icon = this.lifeIcons[this.livesLeft]
    if (!icon) return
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
      bubble.setFillStyle(full ? COLOR.teal : COLOR.white, full ? 1 : 0.1)
    })
  }

  private handleFailed(questionId: string) {
    if (!this.isAwaiting(questionId)) return
    this.phase = 'feedback'
    this.showSwirl(false)
    this.focusLane(null)
    // In the open water between the gate's stop and where it will reappear.
    const y = this.gate ? this.gate.startY + this.gate.height / 2 + 64 : TURTLE_Y - 110
    this.noticeText
      .setText("Oops! That didn't go through. Let's try that one again.")
      .setY(Math.min(y, TURTLE_Y - 110))
      .setVisible(true)
    // Back up and re-present the same gate from the "Ready?" beat.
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

  /** Speeds the reef back up and carries the gate past the turtle. */
  private swimThrough(onDone: () => void) {
    const gate = this.gate
    if (!gate) return onDone()
    this.tweens.add({ targets: this.world, speed: 1.6, duration: 300 })
    this.tweens.add({
      targets: gate.container,
      y: FIELD_BOTTOM + gate.height / 2 + 40,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeIn',
      onComplete: onDone,
    })
  }

  private nextQuestion() {
    this.clearGate()
    this.current++
    if (this.current < this.questions.length) {
      this.showQuestion(true)
    } else if (this.options.endless) {
      this.round++
      this.current = 0
      this.shuffleOrder()
      this.showQuestion(true)
    } else {
      this.finish('complete')
    }
  }

  /** A new order for the next round, not starting with the question that just ended one. */
  private shuffleOrder() {
    const last = this.order[this.order.length - 1]
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = PMath.Between(0, i)
      ;[this.order[i], this.order[j]] = [this.order[j], this.order[i]]
    }
    if (this.order.length > 1 && this.order[0] === last) {
      ;[this.order[0], this.order[1]] = [this.order[1], this.order[0]]
    }
  }

  /** Like finish_play: the question count, or more once an endless game passes it. */
  private total(): number {
    return Math.max(this.questions.length, this.answered)
  }

  private updateHud() {
    // Kept short so the HUD has room for the streak meter, lives, and 5-digit points.
    const n = this.current + 1
    const count = this.questions.length
    this.progressText.setText(
      this.options.endless
        ? `Round ${this.round + 1} · ${n}/${count}`
        : `Question ${n} of ${count}`,
    )
    this.scoreText.setText(`${this.points} pts`)
  }

  private finish(reason: 'complete' | 'out-of-lives') {
    this.phase = 'done'
    this.readyTimer?.remove()
    this.clearGate()
    const total = this.total()
    this.tweens.add({ targets: this.world, speed: 0.25, duration: 600 })
    this.layoutPrompt(reason === 'complete' ? 'Level complete!' : 'Out of lives!')
    this.progressText.setText('All done!')
    playSound('finish')

    // Clear the lanes and let the turtle do a happy loop in the middle.
    for (const strip of this.laneStrips) strip.setVisible(false)
    this.laneLines.clear()
    this.tweens.killTweensOf(this.turtle)
    this.tweens.add({ targets: this.turtle, x: WIDTH / 2, duration: 500, ease: 'Sine.easeInOut' })
    this.tweens.add({ targets: this.turtle, angle: 360, duration: 900, delay: 400 })

    // The best is only known for real plays; previews don't show it.
    const best = this.options.bestPoints ?? null
    const highScore =
      best === null ? null : this.points > best ? 'New high score! 🎉' : `Your best: ${best} pts`
    const style = { fontFamily: FONT, fontStyle: 'bold', color: '#062c55' }
    const right = `${this.score} right ${this.score === 1 ? 'answer' : 'answers'}`
    const panel = this.add
      .container(WIDTH / 2, 290, [
        this.add
          .rectangle(0, 0, 480, highScore ? 230 : 180, COLOR.white)
          .setRounded(32)
          .setStrokeStyle(5, COLOR.teal),
        this.add
          .text(0, highScore ? -62 : -32, `${this.points} points`, { ...style, fontSize: '46px' })
          .setOrigin(0.5),
        this.add.text(0, highScore ? 0 : 30, right, { ...style, fontSize: '30px' }).setOrigin(0.5),
        ...(highScore
          ? [
              this.add
                .text(0, 56, highScore, {
                  ...style,
                  fontSize: '30px',
                  color: this.points > (best ?? 0) ? '#1e8449' : '#062c55',
                })
                .setOrigin(0.5),
            ]
          : []),
      ])
      .setDepth(8)
      .setScale(0)
    this.tweens.add({ targets: panel, scale: 1, duration: 450, ease: 'Back.easeOut' })

    emitGameEvent('game-complete', { score: this.score, total, points: this.points })
  }
}
