import { Geom, Scene, Scenes } from 'phaser'
import type { GameObjects, Input } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import {
  GAME_FONT as FONT,
  GAME_HEIGHT as HEIGHT,
  GAME_WIDTH as WIDTH,
} from '@/games/shared/constants'
import { createQuestionClock } from '@/games/shared/questionClock'
import { playSound } from '@/games/sound'
import type { AnswerResult, GameOptions, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

const TARGET_Y = 330
const TARGET_RADIUS = 68

const COLOR = {
  navy: 0x062c55,
  teal: 0x1fb5c9,
  coral: 0xff7f6e,
  white: 0xffffff,
  sand: 0xf3d9a4,
  sandDark: 0xe8c88a,
  right: 0x2ecc71,
  wrong: 0xe5484d,
}

type Target = {
  index: number
  container: GameObjects.Container
  ring: GameObjects.Arc
}

export type TargetShootData = {
  questionSet: PlayableQuestionSet
  options: GameOptions
}

/**
 * Multiple-choice "target shoot": one question at a time, one target per choice.
 * The scene never knows the answers: each tap is emitted as an `answer` event and the
 * scene stays locked until React replies with `answer-result` (or `answer-failed`, which
 * asks the player to tap again). Reports progress and the final result on the EventBus.
 */
export class TargetShootScene extends Scene {
  static readonly KEY = 'TargetShootScene'

  private questions: PlayableQuestion[] = []
  private current = 0
  private score = 0
  private locked = true
  /** The tapped target (or 'timeout') while its answer is being graded. */
  private pending: Target | 'timeout' | null = null
  private options: GameOptions = { timeLimitSeconds: null, speedBonus: false }
  private clock!: ReturnType<typeof createQuestionClock>
  private targets: Target[] = []
  private promptText!: GameObjects.Text
  private noticeText!: GameObjects.Text
  private progressText!: GameObjects.Text
  private scoreText!: GameObjects.Text
  private crosshair!: GameObjects.Container

  constructor() {
    super(TargetShootScene.KEY)
  }

  init(data: TargetShootData) {
    this.questions = data.questionSet.questions
    this.options = data.options
    this.current = 0
    this.score = 0
    this.locked = true
    this.pending = null
    this.targets = []
  }

  create() {
    this.drawBackground()

    this.add
      .rectangle(WIDTH / 2, 96, 720, 128, COLOR.white)
      .setRounded(28)
      .setStrokeStyle(5, COLOR.teal)
    this.promptText = this.add
      .text(WIDTH / 2, 96, '', {
        fontFamily: FONT,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)

    const hudStyle = { fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#062c55' }
    this.progressText = this.add.text(32, HEIGHT - 38, '', hudStyle).setOrigin(0, 0.5)
    this.scoreText = this.add.text(WIDTH - 32, HEIGHT - 38, '', hudStyle).setOrigin(1, 0.5)
    this.noticeText = this.add
      .text(WIDTH / 2, 196, '', {
        fontFamily: FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#062c55',
        backgroundColor: '#fff3d6',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(false)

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

    this.clock = createQuestionClock(this, this.options.timeLimitSeconds)
    this.createCrosshair()
    this.input.on('pointerdown', (pointer: Input.Pointer) =>
      this.shotRipple(pointer.worldX, pointer.worldY),
    )

    this.showQuestion()
    emitGameEvent('current-scene-ready', this)
  }

  private drawBackground() {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x3cb4d8, 0x3cb4d8, 0x0b4f8a, 0x0b4f8a, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)
    bg.fillStyle(COLOR.sandDark).fillEllipse(WIDTH / 2, HEIGHT + 30, WIDTH * 1.5, 190)
    bg.fillStyle(COLOR.sand).fillEllipse(WIDTH / 2, HEIGHT + 50, WIDTH * 1.4, 170)

    // Ambient bubbles drifting up.
    for (let i = 0; i < 12; i++) {
      const bubble = this.add
        .circle((i * 71 + 30) % WIDTH, HEIGHT - 60, 4 + (i % 4) * 2, COLOR.white, 0.25)
        .setStrokeStyle(2, COLOR.white, 0.6)
      this.tweens.add({
        targets: bubble,
        y: -20,
        x: bubble.x + (i % 2 ? 20 : -20),
        duration: 7000 + (i % 5) * 1200,
        delay: i * 600,
        repeat: -1,
      })
    }
  }

  private createCrosshair() {
    const ring = this.add.circle(0, 0, 20).setStrokeStyle(4, COLOR.white)
    const lines = this.add.graphics().lineStyle(4, COLOR.white)
    lines
      .lineBetween(-30, 0, -10, 0)
      .lineBetween(10, 0, 30, 0)
      .lineBetween(0, -30, 0, -10)
      .lineBetween(0, 10, 0, 30)
    const dot = this.add.circle(0, 0, 3, COLOR.coral)
    this.crosshair = this.add.container(-100, -100, [ring, lines, dot]).setDepth(10)

    this.input.setDefaultCursor('none')
    this.input.on('pointermove', (pointer: Input.Pointer) => {
      this.crosshair.setPosition(pointer.worldX, pointer.worldY)
    })
  }

  private shotRipple(x: number, y: number) {
    const ripple = this.add.circle(x, y, 10).setStrokeStyle(4, COLOR.white).setDepth(9)
    this.tweens.add({
      targets: ripple,
      scale: 3,
      alpha: 0,
      duration: 300,
      onComplete: () => ripple.destroy(),
    })
  }

  private showQuestion() {
    const question = this.questions[this.current]
    this.promptText.setText(question.prompt)
    this.updateHud()

    const count = question.choices.length
    this.targets = question.choices.map((choice, index) => {
      const x = (WIDTH * (index + 1)) / (count + 1)
      return this.createTarget(x, TARGET_Y, choice, index)
    })
    this.locked = false
    this.clock.start(() => this.timeUp())
  }

  private createTarget(x: number, y: number, label: string, index: number): Target {
    const r = TARGET_RADIUS
    const ring = this.add.circle(0, 0, r, COLOR.coral).setStrokeStyle(5, COLOR.white)
    const rings = [
      this.add.circle(0, 0, r * 0.82, COLOR.white),
      this.add.circle(0, 0, r * 0.66, COLOR.coral),
      this.add.circle(0, 0, r * 0.5, COLOR.white),
    ]
    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    const maxTextWidth = r * 0.95
    if (text.width > maxTextWidth) text.setScale(maxTextWidth / text.width)

    const container = this.add.container(x, y, [ring, ...rings, text]).setScale(0)
    const target: Target = { index, container, ring }

    // Shapes use a top-left local origin, so the hit circle is centred at (r, r).
    ring.setInteractive(new Geom.Circle(r, r, r), Geom.Circle.Contains)
    ring.on('pointerover', () => !this.locked && container.setScale(1.08))
    ring.on('pointerout', () => !this.locked && container.setScale(1))
    ring.on('pointerdown', () => this.shoot(target))

    this.tweens.add({
      targets: container,
      scale: 1,
      duration: 350,
      delay: index * 90,
      ease: 'Back.easeOut',
    })
    this.tweens.add({
      targets: container,
      y: y - 18,
      duration: 1100 + index * 140,
      delay: index * 120,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    return target
  }

  private shoot(target: Target) {
    if (this.locked) return
    this.locked = true
    this.pending = target
    this.noticeText.setVisible(false)
    this.dimOthers(target)
    playSound('click')
    const elapsedMs = this.clock.elapsedMs()
    this.clock.stop()
    emitGameEvent('answer', {
      questionId: this.questions[this.current].id,
      choiceIndex: target.index,
      elapsedMs,
    })
  }

  /** The question timer ran out: report it as a wrong answer (choice -1). */
  private timeUp() {
    if (this.locked) return
    this.locked = true
    this.pending = 'timeout'
    playSound('timeup')
    this.noticeText.setText("Time's up!").setVisible(true)
    emitGameEvent('answer', {
      questionId: this.questions[this.current].id,
      choiceIndex: -1,
      elapsedMs: (this.options.timeLimitSeconds ?? 0) * 1000,
    })
  }

  private dimOthers(chosen: Target | null) {
    for (const t of this.targets) t.container.setAlpha(chosen && t !== chosen ? 0.5 : 1)
  }

  private isAwaiting(questionId: string): boolean {
    return this.pending !== null && this.questions[this.current]?.id === questionId
  }

  private handleResult(result: AnswerResult) {
    if (!this.isAwaiting(result.questionId)) return
    // Normally the tapped target. After a retry the server may have graded an earlier
    // tap that did reach it, so show feedback on the choice it actually recorded.
    const tapped = this.pending === 'timeout' ? null : this.pending
    const target = this.targets.find((t) => t.index === result.chosenIndex) ?? tapped
    this.pending = null
    this.dimOthers(null)

    const correct = result.isCorrect
    if (correct && target) {
      this.score++
      playSound('correct')
      this.popTarget(target)
      const earned = this.options.speedBonus ? `+${result.points}` : '+1'
      this.floatText(target.container.x, target.container.y - 90, earned, '#2ecc71')
    } else {
      if (target) {
        playSound('wrong')
        this.missTarget(target)
      }
      const answer = this.targets.find((t) => t.index === result.correctIndex)
      if (answer) answer.ring.setStrokeStyle(10, COLOR.right)
    }

    this.updateHud()
    emitGameEvent('score-changed', {
      score: this.score,
      answered: this.current + 1,
      total: this.questions.length,
    })

    this.time.delayedCall(correct ? 800 : 1500, () => this.nextQuestion())
  }

  private handleFailed(questionId: string) {
    if (!this.isAwaiting(questionId)) return
    this.pending = null
    this.dimOthers(null)
    this.noticeText.setText("Oops! That didn't go through. Tap your answer again.").setVisible(true)
    this.locked = false
  }

  private popTarget(target: Target) {
    this.tweens.killTweensOf(target.container)
    this.tweens.add({
      targets: target.container,
      scale: 1.4,
      alpha: 0,
      duration: 280,
      ease: 'Quad.easeOut',
    })
  }

  private missTarget(target: Target) {
    target.ring.setFillStyle(COLOR.wrong)
    this.tweens.killTweensOf(target.container)
    this.tweens.add({
      targets: target.container,
      x: target.container.x + 10,
      duration: 50,
      yoyo: true,
      repeat: 4,
    })
  }

  private floatText(x: number, y: number, message: string, color: string) {
    const text = this.add
      .text(x, y, message, { fontFamily: FONT, fontSize: '44px', fontStyle: 'bold', color })
      .setOrigin(0.5)
      .setStroke('#ffffff', 6)
    this.tweens.add({
      targets: text,
      y: y - 50,
      alpha: 0,
      duration: 800,
      onComplete: () => text.destroy(),
    })
  }

  private clearTargets() {
    for (const target of this.targets) {
      this.tweens.killTweensOf(target.container)
      target.container.destroy()
    }
    this.targets = []
  }

  private nextQuestion() {
    this.clearTargets()
    this.noticeText.setVisible(false)
    this.current++
    if (this.current < this.questions.length) {
      this.showQuestion()
    } else {
      this.finish()
    }
  }

  private updateHud() {
    this.progressText.setText(`Question ${this.current + 1} of ${this.questions.length}`)
    this.scoreText.setText(`Score: ${this.score}`)
  }

  private finish() {
    const total = this.questions.length
    const great = this.score / total >= 0.8
    this.promptText.setText(great ? 'Great job!' : 'Nice try!')
    this.progressText.setText('All done!')
    this.clock.stop()
    playSound('finish')

    const panel = this.add.container(WIDTH / 2, TARGET_Y, [
      this.add.rectangle(0, 0, 460, 200, COLOR.white).setRounded(32).setStrokeStyle(5, COLOR.teal),
      this.add
        .text(0, -30, `You got ${this.score} of ${total}!`, {
          fontFamily: FONT,
          fontSize: '42px',
          fontStyle: 'bold',
          color: '#062c55',
        })
        .setOrigin(0.5),
      this.add
        .text(0, 40, '⭐'.repeat(Math.max(1, Math.round((this.score / total) * 3))), {
          fontSize: '44px',
        })
        .setOrigin(0.5),
    ])
    panel.setScale(0)
    this.tweens.add({ targets: panel, scale: 1, duration: 450, ease: 'Back.easeOut' })

    this.input.setDefaultCursor('default')
    this.crosshair.setVisible(false)
    emitGameEvent('game-complete', { score: this.score, total })
  }
}
