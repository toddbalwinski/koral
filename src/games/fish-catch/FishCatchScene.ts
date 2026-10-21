import { Scene, Scenes } from 'phaser'
import type { GameObjects } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import {
  GAME_FONT as FONT,
  GAME_HEIGHT as HEIGHT,
  GAME_WIDTH as WIDTH,
} from '@/games/shared/constants'
import { createQuestionClock } from '@/games/shared/questionClock'
import { playSound } from '@/games/sound'
import type { AnswerResult, GameOptions, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

const COLORS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]

type Fish = {
  index: number
  container: GameObjects.Container
  /** Body, tail and eye. Flipped to face the swim direction; the label is not. */
  shape: GameObjects.Container
  body: GameObjects.Ellipse
}

export type FishCatchData = { questionSet: PlayableQuestionSet; options: GameOptions }

/**
 * Multiple-choice "fish catch": one fish per choice swims across the screen; tap the
 * fish with the right answer. Same protocol as TargetShootScene: emit `answer`, stay
 * locked until React replies `answer-result` (or `answer-failed` to retry).
 */
export class FishCatchScene extends Scene {
  static readonly KEY = 'FishCatchScene'

  private questions: PlayableQuestion[] = []
  private current = 0
  private score = 0
  private locked = true
  private pending: Fish | 'timeout' | null = null
  private options: GameOptions = { timeLimitSeconds: null, speedBonus: false }
  private clock!: ReturnType<typeof createQuestionClock>
  private fish: Fish[] = []
  private promptText!: GameObjects.Text
  private noticeText!: GameObjects.Text
  private hudText!: GameObjects.Text

  constructor() {
    super(FishCatchScene.KEY)
  }

  init(data: FishCatchData) {
    this.questions = data.questionSet.questions
    this.options = data.options
    this.current = 0
    this.score = 0
    this.locked = true
    this.pending = null
    this.fish = []
  }

  create() {
    const bg = this.add.graphics()
    bg.fillGradientStyle(0x7fdbe8, 0x7fdbe8, 0x0b4f8a, 0x0b4f8a, 1)
    bg.fillRect(0, 0, WIDTH, HEIGHT)

    this.add.rectangle(WIDTH / 2, 80, 720, 110, 0xffffff).setRounded(28)
    this.promptText = this.add
      .text(WIDTH / 2, 80, '', {
        fontFamily: FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)
    this.hudText = this.add
      .text(WIDTH / 2, HEIGHT - 28, '', {
        fontFamily: FONT,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    this.noticeText = this.add
      .text(WIDTH / 2, 170, '', {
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

    const offResult = onGameEvent('answer-result', (r) => this.handleResult(r))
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
    this.showQuestion()
    emitGameEvent('current-scene-ready', this)
  }

  private showQuestion() {
    const question = this.questions[this.current]
    this.promptText.setText(question.prompt)
    this.updateHud()
    this.fish = question.choices.map((choice, index) => {
      // 85px apart so fish never overlap and 4 choices clear the score line.
      return this.createFish(choice, index, 215 + index * 85)
    })
    this.locked = false
    this.clock.start(() => this.timeUp())
  }

  private createFish(label: string, index: number, y: number): Fish {
    const body = this.add
      .ellipse(0, 0, 190, 80, COLORS[index % COLORS.length])
      .setStrokeStyle(4, 0xffffff)
    const tail = this.add.triangle(-105, 0, 0, 0, 40, -34, 40, 34, COLORS[index % COLORS.length])
    const eye = this.add.circle(52, -12, 7, 0x062c55)
    const text = this.add
      .text(0, 2, label, {
        fontFamily: FONT,
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    if (text.width > 110) text.setScale(110 / text.width)
    const fromLeft = index % 2 === 0
    const shape = this.add.container(0, 0, [tail, body, eye])
    if (!fromLeft) shape.setScale(-1, 1) // face left
    // Start on screen (not off the edge) so every answer is tappable right away.
    const container = this.add.container(fromLeft ? 130 : WIDTH - 130, y, [shape, text])
    const fish: Fish = { index, container, shape, body }
    body.setInteractive({ useHandCursor: true })
    body.on('pointerdown', () => this.catchFish(fish))
    // Swim back and forth so a slow reader never loses the choice for long.
    this.tweens.add({
      targets: container,
      x: fromLeft ? WIDTH - 130 : 130,
      duration: 5000 + index * 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onYoyo: () => shape.setScale(-shape.scaleX, 1),
      onRepeat: () => shape.setScale(-shape.scaleX, 1),
    })
    return fish
  }

  private catchFish(fish: Fish) {
    if (this.locked) return
    this.locked = true
    this.pending = fish
    this.noticeText.setVisible(false)
    for (const f of this.fish) f.container.setAlpha(f === fish ? 1 : 0.5)
    playSound('click')
    const elapsedMs = this.clock.elapsedMs()
    this.clock.stop()
    emitGameEvent('answer', {
      questionId: this.questions[this.current].id,
      choiceIndex: fish.index,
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

  private isAwaiting(questionId: string): boolean {
    return this.pending !== null && this.questions[this.current]?.id === questionId
  }

  private handleResult(result: AnswerResult) {
    if (!this.isAwaiting(result.questionId)) return
    const tapped = this.pending === 'timeout' ? null : this.pending
    const fish = this.fish.find((f) => f.index === result.chosenIndex) ?? tapped
    this.pending = null
    for (const f of this.fish) f.container.setAlpha(1)

    if (result.isCorrect && fish) {
      this.score++
      playSound('correct')
      this.floatText(
        fish.container.x,
        fish.container.y - 60,
        this.options.speedBonus ? `+${result.points}` : '+1',
      )
      this.tweens.killTweensOf(fish.container)
      this.tweens.add({ targets: fish.container, y: -80, duration: 600, ease: 'Quad.easeIn' })
    } else {
      if (fish) {
        playSound('wrong')
        fish.body.setFillStyle(0xe5484d)
      }
      const right = this.fish.find((f) => f.index === result.correctIndex)
      right?.body.setStrokeStyle(10, 0x2ecc71)
    }
    this.updateHud()
    emitGameEvent('score-changed', {
      score: this.score,
      answered: this.current + 1,
      total: this.questions.length,
    })
    this.time.delayedCall(result.isCorrect ? 800 : 1500, () => this.nextQuestion())
  }

  private handleFailed(questionId: string) {
    if (!this.isAwaiting(questionId)) return
    this.pending = null
    for (const f of this.fish) f.container.setAlpha(1)
    this.noticeText.setText("Oops! That didn't go through. Catch it again.").setVisible(true)
    this.locked = false
  }

  private floatText(x: number, y: number, message: string) {
    const text = this.add
      .text(x, y, message, {
        fontFamily: FONT,
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#2ecc71',
      })
      .setOrigin(0.5)
      .setStroke('#ffffff', 6)
      .setDepth(8)
    this.tweens.add({
      targets: text,
      y: y - 50,
      alpha: 0,
      duration: 800,
      onComplete: () => text.destroy(),
    })
  }

  private nextQuestion() {
    this.noticeText.setVisible(false)
    for (const f of this.fish) {
      this.tweens.killTweensOf(f.container)
      f.container.destroy()
    }
    this.fish = []
    this.current++
    if (this.current < this.questions.length) this.showQuestion()
    else this.finish()
  }

  private updateHud() {
    this.hudText.setText(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}  ·  Score: ${this.score}`,
    )
  }

  private finish() {
    const total = this.questions.length
    this.promptText.setText(this.score / total >= 0.8 ? 'Great job!' : 'Nice try!')
    this.hudText.setText('All done!')
    this.clock.stop()
    playSound('finish')
    this.add
      .text(WIDTH / 2, 330, `You caught ${this.score} of ${total}! 🐟`, {
        fontFamily: FONT,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
    emitGameEvent('game-complete', { score: this.score, total })
  }
}
