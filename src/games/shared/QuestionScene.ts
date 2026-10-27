import { Scene, Scenes } from 'phaser'
import type { GameObjects } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import { GAME_FONT, GAME_WIDTH } from '@/games/shared/constants'
import { createQuestionClock } from '@/games/shared/questionClock'
import { playSound } from '@/games/sound'
import type { AnswerResult, GameOptions, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

/** Data every question scene is started with (see startGame). */
export type QuestionSceneData = { questionSet: PlayableQuestionSet; options: GameOptions }

/** One tappable answer on screen. `index` is the choice's position in the question. */
export type Choice = { index: number; container: GameObjects.Container }

/**
 * Shared rules for multiple-choice scenes. A scene never knows the answers: a tap is emitted
 * as an `answer` event, the scene stays locked until React replies `answer-result` (or
 * `answer-failed`, which asks the player to tap again), and progress and the final result are
 * reported on the EventBus. The per-question timer sends choice -1 when time runs out.
 *
 * A game only describes how it looks: build the screen in `create()` (ending with `start()`),
 * draw a question's choices in `renderQuestion`, and react to results in the hooks below.
 */
export abstract class QuestionScene<C extends Choice> extends Scene {
  protected questions: PlayableQuestion[] = []
  protected options: GameOptions = { timeLimitSeconds: null, speedBonus: false }
  protected current = 0
  protected score = 0
  protected locked = true
  protected choices: C[] = []
  protected noticeText!: GameObjects.Text
  private clock!: ReturnType<typeof createQuestionClock>
  /** The tapped choice (or 'timeout') while its answer is being graded. */
  private pending: C | 'timeout' | null = null

  /** Shown when grading fails, e.g. "Tap your answer again." */
  protected abstract readonly retryMessage: string

  init(data: QuestionSceneData) {
    this.questions = data.questionSet.questions
    this.options = data.options
    this.current = 0
    this.score = 0
    this.locked = true
    this.pending = null
    this.choices = []
  }

  /** Draws the prompt, updates the HUD, and returns one choice per answer. */
  protected abstract renderQuestion(question: PlayableQuestion): C[]
  /** Dims every choice except `chosen`; `null` restores them all. */
  protected abstract dim(chosen: C | null): void
  protected abstract onCorrect(choice: C, result: AnswerResult): void
  protected abstract onWrong(choice: C): void
  /** Marks the right answer after a wrong one (only called when answers are revealed). */
  protected abstract revealCorrect(choice: C): void
  protected abstract updateHud(): void
  /** Runs after every graded answer, including timeouts, before the HUD updates. Optional. */
  protected afterResult?(result: AnswerResult): void
  /** Draws the end screen. The base class has already stopped the clock and played the sound. */
  protected abstract showFinish(total: number): void

  /** The yellow message box used for "Time's up!" and retry messages. */
  protected createNotice(y: number) {
    this.noticeText = this.add
      .text(GAME_WIDTH / 2, y, '', {
        fontFamily: GAME_FONT,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#062c55',
        backgroundColor: '#fff3d6',
        padding: { x: 16, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(false)
  }

  /** Call at the end of create(), once the scene's own objects and notice exist. */
  protected start() {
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
    this.showQuestion()
    emitGameEvent('current-scene-ready', this)
  }

  private showQuestion() {
    this.choices = this.renderQuestion(this.questions[this.current])
    this.locked = false
    this.clock.start(() => this.timeUp())
  }

  /** A choice was tapped: lock, stop the clock, and ask React to grade it. */
  protected submit(choice: C) {
    if (this.locked) return
    this.locked = true
    this.pending = choice
    this.noticeText.setVisible(false)
    this.dim(choice)
    playSound('click')
    const elapsedMs = this.clock.elapsedMs()
    this.clock.stop()
    emitGameEvent('answer', {
      questionId: this.questions[this.current].id,
      choiceIndex: choice.index,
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
    // Normally the tapped choice. After a retry the server may have graded an earlier tap
    // that did reach it, so show feedback on the choice it actually recorded.
    const tapped = this.pending === 'timeout' ? null : this.pending
    const choice = this.choices.find((c) => c.index === result.chosenIndex) ?? tapped
    this.pending = null
    this.dim(null)

    if (result.isCorrect && choice) {
      this.score++
      playSound('correct')
      this.onCorrect(choice, result)
    } else {
      if (choice) {
        playSound('wrong')
        this.onWrong(choice)
      }
      const right = this.choices.find((c) => c.index === result.correctIndex)
      if (right) this.revealCorrect(right)
    }

    this.afterResult?.(result)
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
    this.dim(null)
    this.noticeText.setText(`Oops! That didn't go through. ${this.retryMessage}`).setVisible(true)
    this.locked = false
  }

  /** Floats a short message (like "+850") up from a point and fades it out. */
  protected floatText(x: number, y: number, message: string) {
    const text = this.add
      .text(x, y, message, {
        fontFamily: GAME_FONT,
        fontSize: '42px',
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

  /** "+points" when the speed bonus is on, otherwise "+1". */
  protected scoreLabel(result: AnswerResult): string {
    return this.options.speedBonus ? `+${result.points}` : '+1'
  }

  private nextQuestion() {
    for (const choice of this.choices) {
      this.tweens.killTweensOf(choice.container)
      choice.container.destroy()
    }
    this.choices = []
    this.noticeText.setVisible(false)
    this.current++
    if (this.current < this.questions.length) this.showQuestion()
    else this.finish()
  }

  private finish() {
    const total = this.questions.length
    this.clock.stop()
    playSound('finish')
    this.showFinish(total)
    emitGameEvent('game-complete', { score: this.score, total })
  }
}
