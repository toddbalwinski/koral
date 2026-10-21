import { Math as PMath, Scene, Scenes } from 'phaser'
import type { GameObjects, Input } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import type { AnswerResult, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

const WIDTH = 800
const HEIGHT = 600
const HUD_HEIGHT = 56
const FIELD_BOTTOM = HEIGHT - HUD_HEIGHT
const TURTLE_Y = FIELD_BOTTOM - 70
const MAX_LANES = 4
const DECOR_COUNT = 10
/** How fast the reef floor scrolls while swimming, in px per second. */
const SWIM_SPEED = 48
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
}

export type ReefRunnerData = {
  questionSet: PlayableQuestionSet
}

/**
 * Multiple-choice "reef runner": a sea turtle swims up a reef with one lane per choice.
 * The scene never knows the answers: the chosen lane is emitted as an `answer` event and
 * the scene stays locked until React replies with `answer-result` (or `answer-failed`).
 * Reports progress and the final result on the EventBus, like TargetShootScene.
 */
export class ReefRunnerScene extends Scene {
  static readonly KEY = 'ReefRunnerScene'

  private questions: PlayableQuestion[] = []
  private current = 0
  private score = 0
  /** Whether the player can change lanes right now. */
  private canSteer = false
  private awaiting = false
  private laneCount = 2
  private lane = 0
  /** Multiplies SWIM_SPEED; tweened to slow the reef down and speed it back up. */
  private world = { speed: 1 }
  private fieldTop = 0

  private floor!: GameObjects.TileSprite
  private decor: GameObjects.Container[] = []
  private laneStrips: GameObjects.Rectangle[] = []
  private laneLines!: GameObjects.Graphics
  private laneLabels: GameObjects.Text[] = []
  private turtle!: GameObjects.Container
  private promptPanel!: GameObjects.Rectangle
  private promptText!: GameObjects.Text
  private progressText!: GameObjects.Text
  private scoreText!: GameObjects.Text

  constructor() {
    super(ReefRunnerScene.KEY)
  }

  init(data: ReefRunnerData) {
    this.questions = data.questionSet.questions
    this.current = 0
    this.score = 0
    this.canSteer = false
    this.awaiting = false
    this.lane = 0
    this.world = { speed: 1 }
    this.decor = []
    this.laneStrips = []
    this.laneLabels = []
  }

  create() {
    this.drawReef()
    this.createLanes()
    this.turtle = this.createTurtle()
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

  update(_time: number, delta: number) {
    const dy = (SWIM_SPEED * this.world.speed * delta) / 1000
    this.floor.tilePositionY -= dy
    // Recycle decorations that scroll off the bottom back to the top.
    for (const item of this.decor) {
      item.y += dy
      if (item.y > FIELD_BOTTOM + 40) {
        item.y -= FIELD_BOTTOM + 80
        item.x = PMath.Between(30, WIDTH - 30)
      }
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
      this.laneLabels.push(
        this.add
          .text(0, FIELD_BOTTOM - 22, String(i + 1), {
            fontFamily: FONT,
            fontSize: '28px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5)
          .setAlpha(0.7),
      )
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
      this.laneLabels[i].setVisible(visible).setX(this.laneX(i))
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
      keyboard.addCapture('LEFT,RIGHT')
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
      case 'Enter':
      case 'Space':
        // Temporary until gates arrive: submit the current lane.
        this.submit()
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
    } else if (pointer.upY >= this.fieldTop && pointer.upY < FIELD_BOTTOM) {
      this.steerTo(Math.floor(pointer.upX / this.laneWidth()))
    }
  }

  /** Moves the turtle to a lane. Out-of-range lanes (e.g. key 4 with 3 choices) are ignored. */
  private steerTo(index: number) {
    if (!this.canSteer || index < 0 || index >= this.laneCount || index === this.lane) return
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

  // Question flow --------------------------------------------------------------

  private showQuestion() {
    const question = this.questions[this.current]
    this.laneCount = question.choices.length
    this.fieldTop = this.layoutPrompt(question.prompt)
    // Start each question in a middle lane so every choice is a short swim away.
    this.lane = Math.floor((this.laneCount - 1) / 2)
    this.layoutLanes()
    this.swimTo(this.lane)
    this.laneLabels.forEach((label, i) => label.setText(question.choices[i] ?? ''))
    this.updateHud()
    this.canSteer = true
  }

  private submit() {
    if (!this.canSteer) return
    this.canSteer = false
    this.awaiting = true
    emitGameEvent('answer', { questionId: this.questions[this.current].id, choiceIndex: this.lane })
  }

  private isAwaiting(questionId: string): boolean {
    return this.awaiting && this.questions[this.current]?.id === questionId
  }

  private handleResult(result: AnswerResult) {
    if (!this.isAwaiting(result.questionId)) return
    this.awaiting = false
    if (result.isCorrect) this.score++
    this.updateHud()
    emitGameEvent('score-changed', {
      score: this.score,
      answered: this.current + 1,
      total: this.questions.length,
    })
    this.current++
    if (this.current < this.questions.length) {
      this.showQuestion()
    } else {
      this.finish()
    }
  }

  private handleFailed(questionId: string) {
    if (!this.isAwaiting(questionId)) return
    this.awaiting = false
    this.canSteer = true
  }

  private updateHud() {
    this.progressText.setText(`Question ${this.current + 1} of ${this.questions.length}`)
    this.scoreText.setText(`Score: ${this.score}`)
  }

  private finish() {
    const total = this.questions.length
    this.layoutPrompt(`You got ${this.score} of ${total}!`)
    this.progressText.setText('All done!')
    emitGameEvent('game-complete', { score: this.score, total })
  }
}
