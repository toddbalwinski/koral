import { Scene, Scenes } from 'phaser'
import type { GameObjects, Time } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import {
  contrastStroke,
  gameFont,
  GAME_HEIGHT,
  GAME_WIDTH,
  strongColours,
} from '@/games/shared/constants'
import { comboTier, effectPlan } from '@/games/shared/juice'
import { stageOf } from '@/games/shared/twists'
import type { EffectPlan } from '@/games/shared/juice'
import { createJuice } from '@/games/shared/juiceRunner'
import type { Juice } from '@/games/shared/juiceRunner'
import { reducedMotion } from '@/games/shared/motion'
import { GO_MS, choiceForKey, readingMs } from '@/games/shared/pacing'
import { createQuestionClock } from '@/games/shared/questionClock'
import { musicTheme } from '@/games/music'
import { playSound, startMusic } from '@/games/sound'
import { isTypedQuestion } from '@/lib/questionSet'
import { isBigQuestion, SLOWMO_FACTOR } from '@/lib/scoring'
import type { AnswerResult, GameOptions, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

/** Data every question scene is started with (see startGame). */
export type QuestionSceneData = { questionSet: PlayableQuestionSet; options: GameOptions }

/** One tappable answer on screen. `index` is the choice's position in the question. */
export type Choice = { index: number; container: GameObjects.Container }

/** Why a game ended: every question was answered, or the lives ran out. */
export type FinishReason = 'complete' | 'out-of-lives'

/**
 * Shared rules for multiple-choice scenes. A scene never knows the answers: a tap is emitted
 * as an `answer` event, the scene stays locked until React replies `answer-result` (or
 * `answer-failed`, which asks the player to tap again), and progress and the final result are
 * reported on the EventBus. The per-question timer sends choice -1 when time runs out.
 *
 * A game only describes how it looks: build the screen in `create()` (ending with `start()`),
 * draw a question's choices in `renderQuestion`, and react to results in the hooks below.
 *
 * Optional rules from `GameOptions` (Reef Runner today): with `lives`, each wrong answer uses
 * one and the game ends when they run out; with `endless`, the questions start again in a new
 * shuffled `round` instead of finishing. A scene that paces questions itself can override
 * `beginQuestion`, `advance`, and `retry`.
 *
 * Game feel (context/game-design.md §3-§4): the first question waits under "Ready?" (any tap or
 * key skips to "Go!"), keys 1-4 choose answers, and every result comes with an effect plan for
 * the scene to play with `this.juice`. The base plays the combo badge, timeout, and finish
 * effects itself. `this.calm` is true when the player asked for reduced motion.
 */
export abstract class QuestionScene<C extends Choice> extends Scene {
  protected questions: PlayableQuestion[] = []
  protected options: GameOptions = { timeLimitSeconds: null, speedBonus: false }
  /** Position in this round's question order. */
  protected current = 0
  protected score = 0
  /** Points from the server's results, summed. */
  protected points = 0
  /** Answers graded so far, across rounds. */
  protected answered = 0
  /** Which time through the questions (endless games); 0 otherwise. */
  protected round = 0
  /** Wrong answers left before the game ends, or null when lives are off. */
  protected livesLeft: number | null = null
  /** Whether the player holds a shield (Reef Runner with lives; decided by the server). */
  protected shield = false
  /** Slow-mo: the next question (or, once its clock starts, this one) has SLOWMO_FACTOR times the time. */
  protected slowmo = false
  protected locked = true
  protected choices: C[] = []
  protected noticeText!: GameObjects.Text
  protected juice!: Juice
  /** Reduced motion (see motion.ts): scenes skip ambient loops and big motion. */
  protected calm = false
  /** Right answers in a row (all rounds); drives the combo tier. */
  protected comboStreak = 0
  /** Wait under "Ready?" before the first question. Scenes with their own pacing turn it off. */
  protected readyFirst = true
  /** Keys 1-4 choose answers. Scenes with their own controls turn it off. */
  protected keyChoices = true
  private readyPhase = false
  private readyDone = false
  private firstTimer: Time.TimerEvent | null = null
  private clock!: ReturnType<typeof createQuestionClock>
  private clockRunning = false
  private stopMusic: () => void = () => {}
  /** Question indexes in the order this round asks them. */
  private order: number[] = []
  /** The tapped choice (or 'timeout', or 'typed') while its answer is being graded. */
  private pending: C | 'timeout' | 'typed' | null = null

  /** Shown when grading fails, e.g. "Tap your answer again." */
  protected abstract readonly retryMessage: string

  init(data: QuestionSceneData) {
    this.questions = data.questionSet.questions
    this.options = data.options
    this.current = 0
    this.score = 0
    this.points = 0
    this.answered = 0
    this.round = 0
    this.livesLeft = data.options.lives ?? null
    this.shield = false
    this.slowmo = false
    this.order = this.questions.map((_, i) => i)
    this.clockRunning = false
    this.locked = true
    this.pending = null
    this.choices = []
    this.calm = reducedMotion()
    this.comboStreak = 0
    this.readyPhase = false
    this.readyDone = false
    this.firstTimer = null
    if (strongColours()) {
      // Strong colours (high contrast): outline every text the scene adds, so each game,
      // including its effects, gets it without its own code.
      const outline = (object: GameObjects.GameObject) => {
        if (object.type !== 'Text') return
        const text = object as GameObjects.Text
        const size = parseInt(String(text.style.fontSize), 10) || 24
        text.setStroke(contrastStroke(String(text.style.color)), Math.max(3, Math.round(size / 8)))
      }
      this.events.on(Scenes.Events.ADDED_TO_SCENE, outline)
      this.events.once(Scenes.Events.SHUTDOWN, () =>
        this.events.off(Scenes.Events.ADDED_TO_SCENE, outline),
      )
    }
  }

  /** Draws the prompt, updates the HUD, and returns one choice per answer. */
  protected abstract renderQuestion(question: PlayableQuestion): C[]
  /** Dims every choice except `chosen`; `null` restores them all. */
  protected abstract dim(chosen: C | null): void
  /** `plan` is the feedback for this answer (game-design §4.2); play it with `this.juice`. */
  protected abstract onCorrect(choice: C, result: AnswerResult, plan: EffectPlan): void
  protected abstract onWrong(choice: C, plan: EffectPlan): void
  /** Marks the right answer after a wrong one (only called when answers are revealed). */
  protected abstract revealCorrect(choice: C, plan: EffectPlan): void
  /** Where effects draw (below the prompt box) and where the combo badge sits. */
  protected juiceLayout(): { depth: number; comboAt: { x: number; y: number } | null } {
    return { depth: 4, comboAt: { x: GAME_WIDTH / 2, y: GAME_HEIGHT - 38 } }
  }
  protected abstract updateHud(): void
  /** Runs after every graded answer, including timeouts, before the HUD updates. Optional. */
  protected afterResult?(result: AnswerResult): void
  /** Draws the end screen. The base class has already stopped the clock and played the sound. */
  protected abstract showFinish(total: number, reason: FinishReason): void

  /** The question being asked now. */
  protected currentQuestion(): PlayableQuestion {
    return this.questions[this.order[this.current]]
  }

  /** Like finish_play: the question count, or more once an endless game passes it. */
  protected total(): number {
    return Math.max(this.questions.length, this.answered)
  }

  /**
   * Called once a question's choices are drawn. By default the choices unlock and the clock
   * starts at once; a scene that paces questions itself (e.g. a reading pause) can override
   * this and call `startClock()` and set `locked = false` when it's ready.
   */
  protected beginQuestion() {
    if (this.readyFirst && !this.readyDone) {
      this.holdForReady()
      return
    }
    this.locked = false
    this.startClock()
  }

  /** The first question shows its choices, locked, under "Ready?" for the reading time. */
  private holdForReady() {
    this.locked = true
    this.readyPhase = true
    this.noticeText.setText('Ready?').setVisible(true)
    this.firstTimer = this.time.delayedCall(readingMs(this.currentQuestion()), () => this.readyGo())
  }

  /** "Go!", then the choices unlock and the clock starts. Any tap or key gets here early. */
  private readyGo() {
    if (!this.readyPhase) return
    this.readyPhase = false
    this.firstTimer?.remove()
    this.noticeText.setText('Go!')
    this.firstTimer = this.time.delayedCall(GO_MS, () => {
      this.firstTimer = null
      this.readyDone = true
      this.noticeText.setVisible(false)
      this.locked = false
      this.startClock()
    })
  }

  private onKey(event: KeyboardEvent) {
    if (event.repeat) return
    if (this.readyPhase) return this.readyGo()
    if (!this.keyChoices) return
    const index = choiceForKey(event.code, this.choices.length)
    const choice = index === null ? undefined : this.choices.find((c) => c.index === index)
    if (choice) this.submit(choice)
  }

  /** Starts timing the question (and its timer, if the game has one). */
  protected startClock() {
    this.clock.start(() => this.timeUp(), this.slowmo ? SLOWMO_FACTOR : 1)
    this.clockRunning = true
    emitGameEvent('question-timed', { questionId: this.currentQuestion().id, round: this.round })
  }

  /** How long the question has been timed so far; 0 before the clock starts. */
  protected elapsedMs(): number {
    return this.clockRunning ? this.clock.elapsedMs() : 0
  }

  private stopClock() {
    this.clock.stop()
    this.clockRunning = false
  }

  /**
   * Runs after the result's feedback has been shown. By default it waits a moment and moves
   * on; override for a custom transition, and call `next` when it's done.
   */
  protected advance(result: AnswerResult, next: () => void) {
    this.time.delayedCall(result.isCorrect ? 800 : 1500, next)
  }

  /**
   * Runs after a failed save, once the retry message is showing. By default the same
   * choices unlock so the player can answer again; override to re-present the question.
   */
  protected retry() {
    this.locked = false
  }

  /** The yellow message box used for "Time's up!" and retry messages. */
  protected createNotice(y: number) {
    this.noticeText = this.add
      .text(GAME_WIDTH / 2, y, '', {
        fontFamily: gameFont(),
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
    const offTyped = onGameEvent('typed-answer', ({ text }) => this.submitTyped(text))
    const unsubscribe = () => {
      offResult()
      offFailed()
      offTyped()
      // The keyboard is already gone here: just hide React's panel.
      emitGameEvent('typed-question', null)
    }
    this.events.once(Scenes.Events.SHUTDOWN, unsubscribe)
    this.events.once(Scenes.Events.DESTROY, unsubscribe)

    this.clock = createQuestionClock(this, this.options.timeLimitSeconds)
    // Each game's own tune, until the end screen.
    this.stopMusic = startMusic(musicTheme(this.sys.settings.key))
    this.events.once(Scenes.Events.SHUTDOWN, () => this.stopMusic())
    this.events.once(Scenes.Events.DESTROY, () => this.stopMusic())
    this.juice = createJuice(this, this.juiceLayout())
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onKey(event))
    // A tap during "Ready?" skips to "Go!"; it never answers (the choices are still locked).
    this.input.on('pointerdown', () => this.readyPhase && this.readyGo())
    this.showQuestion()
    emitGameEvent('current-scene-ready', this)
  }

  private showQuestion() {
    const question = this.currentQuestion()
    emitGameEvent('question-shown', { prompt: question.prompt, choices: question.choices })
    if (isTypedQuestion(question)) {
      // A typed word or number: React's answer panel covers the game, so there's nothing to
      // draw or read before it ("Ready?" would sit under the panel).
      this.choices = []
      this.readyDone = true
      this.setTypedPanel(question)
    } else {
      this.choices = this.renderQuestion(question)
    }
    this.beginQuestion()
    // Every fifth answer counts double on the server (submit_answer()); say so while it's asked.
    const stage = this.newStage()
    if (isBigQuestion(this.answered + 1) && !this.readyPhase) {
      this.noticeText.setText('Big question! Double points').setVisible(true)
    } else if (stage) {
      this.noticeText.setText(`Stage ${stage} of 3`).setVisible(true)
    } else if (this.slowmo && this.timeLimitSeconds() !== null) {
      this.noticeText.setText('Slow-mo: more time on this one').setVisible(true)
    }
  }

  /**
   * A choice was tapped: lock, stop the clock, and ask React to grade it. `elapsedMs`
   * defaults to the clock; pass it when the answer was decided earlier than it's sent.
   */
  protected submit(choice: C, elapsedMs = this.elapsedMs()) {
    if (this.locked) return
    this.locked = true
    this.pending = choice
    this.noticeText.setVisible(false)
    this.dim(choice)
    playSound('click')
    this.stopClock()
    emitGameEvent('answer', {
      questionId: this.currentQuestion().id,
      choiceIndex: choice.index,
      elapsedMs,
      ...(this.round > 0 ? { round: this.round } : {}),
    })
  }

  /**
   * The stage (2 or 3) this question opens, or null: a round of 6 or more questions is played in
   * thirds (`stageOf()`, game-design §3.2), and the scenes' twists get busier each stage. Not in
   * endless games, whose rounds repeat.
   */
  private newStage(): number | null {
    const total = this.questions.length
    if (this.options.endless || total < 6 || this.current === 0) return null
    const stage = stageOf(this.current, total)
    return stage !== stageOf(this.current - 1, total) ? stage + 1 : null
  }

  /** This question's time limit in seconds (slow-mo included), or null without a timer. */
  protected timeLimitSeconds(): number | null {
    const limit = this.options.timeLimitSeconds
    return limit === null ? null : limit * (this.slowmo ? SLOWMO_FACTOR : 1)
  }

  /** Shows React's typed-answer panel for `question`, or hides it (null). */
  private setTypedPanel(question: PlayableQuestion | null) {
    // While the panel is up the keys type the answer: the game's own keys (and Phaser's
    // preventDefault on arrows and Space) are off.
    const keys = this.input?.keyboard
    if (keys) {
      keys.enabled = !question
      if (question) keys.disableGlobalCapture()
      else keys.enableGlobalCapture()
    }
    emitGameEvent(
      'typed-question',
      question
        ? {
            questionId: question.id,
            prompt: question.prompt,
            type: question.type === 'number' ? 'number' : 'text',
          }
        : null,
    )
  }

  /** The answer panel sent a typed answer: like a tap, it locks, stops the clock and asks for a grade. */
  private submitTyped(text: string) {
    if (this.locked || !isTypedQuestion(this.currentQuestion())) return
    this.locked = true
    this.pending = 'typed'
    this.noticeText.setVisible(false)
    playSound('click')
    const elapsedMs = this.elapsedMs()
    this.stopClock()
    emitGameEvent('answer', {
      questionId: this.currentQuestion().id,
      text,
      elapsedMs,
      ...(this.round > 0 ? { round: this.round } : {}),
    })
  }

  /** The question timer ran out: report it as a wrong answer (choice -1). */
  private timeUp() {
    if (this.locked) return
    this.locked = true
    this.pending = 'timeout'
    playSound('timeup')
    this.noticeText.setText("Time's up!").setVisible(true)
    this.juice.play(effectPlan('timeout', comboTier(this.comboStreak), this.calm), {
      x: this.noticeText.x,
      y: this.noticeText.y,
      banner: this.noticeText,
    })
    emitGameEvent('answer', {
      questionId: this.currentQuestion().id,
      choiceIndex: -1,
      elapsedMs: (this.timeLimitSeconds() ?? 0) * 1000,
      ...(this.round > 0 ? { round: this.round } : {}),
    })
  }

  private isAwaiting(questionId: string): boolean {
    return this.pending !== null && this.currentQuestion()?.id === questionId
  }

  private handleResult(result: AnswerResult) {
    if (!this.isAwaiting(result.questionId)) return
    // Normally the tapped choice. After a retry the server may have graded an earlier tap
    // that did reach it, so show feedback on the choice it actually recorded.
    const typed = this.pending === 'typed'
    const tapped = this.pending === 'timeout' || this.pending === 'typed' ? null : this.pending
    const choice = this.choices.find((c) => c.index === result.chosenIndex) ?? tapped
    this.pending = null
    this.dim(null)
    this.answered++
    this.points += result.points
    if (!result.isCorrect && !result.shielded && this.livesLeft !== null && this.livesLeft > 0) {
      this.livesLeft--
    }
    const shieldNote = result.shielded
      ? 'Your shield saved a life!'
      : result.shield && !this.shield
        ? 'Shield! It saves your next life.'
        : null
    this.shield = result.shield ?? false
    this.slowmo = result.slowmo ?? false
    const note = shieldNote ?? (this.slowmo ? 'Slow-mo! More time for the next question.' : null)

    const tierBefore = comboTier(this.comboStreak)
    this.comboStreak = result.isCorrect ? this.comboStreak + 1 : 0
    const tier = comboTier(this.comboStreak)
    let comboPlan: EffectPlan | null = null
    const center = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 }
    if (result.isCorrect && (choice || typed)) {
      this.score++
      playSound('correct')
      const plan = effectPlan('correct', tier, this.calm)
      // A typed answer has no choice to animate: the burst plays behind the answer panel.
      if (choice) this.onCorrect(choice, result, plan)
      else this.juice.play(plan, { ...center, popup: this.scoreLabel(result) })
    } else {
      if (choice || typed) {
        playSound('wrong')
        comboPlan = effectPlan('wrong', tierBefore, this.calm)
        if (choice) this.onWrong(choice, comboPlan)
      } else {
        comboPlan = effectPlan('timeout', tierBefore, this.calm)
      }
      const right = this.choices.find((c) => c.index === result.correctIndex)
      if (right) this.revealCorrect(right, effectPlan('reveal', 0, this.calm))
    }
    if (tier > tierBefore) {
      comboPlan = effectPlan('combo-up', tier, this.calm)
      this.juice.play(comboPlan, { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 })
    }
    this.juice.setCombo(tier, this.comboStreak, comboPlan)

    if (note) this.noticeText.setText(note).setVisible(true)
    this.afterResult?.(result)
    this.updateHud()
    emitGameEvent('score-changed', {
      score: this.score,
      answered: this.answered,
      total: this.total(),
      points: this.points,
    })
    const outOfLives = this.livesLeft === 0
    this.advance(result, () => (outOfLives ? this.finish('out-of-lives') : this.nextQuestion()))
  }

  private handleFailed(questionId: string) {
    if (!this.isAwaiting(questionId)) return
    this.pending = null
    this.dim(null)
    this.noticeText.setText(`Oops! That didn't go through. ${this.retryMessage}`).setVisible(true)
    this.retry()
  }

  /** A round number badge for a choice, so players know which key picks it (keys 1-4). */
  protected numberBadge(x: number, y: number, index: number): GameObjects.GameObject[] {
    return [
      this.add.circle(x, y, 17, 0x062c55).setStrokeStyle(3, 0xffffff),
      this.add
        .text(x, y, String(index + 1), {
          fontFamily: gameFont(),
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5),
    ]
  }

  /** "+points" when the speed bonus is on, otherwise "+1". */
  protected scoreLabel(result: AnswerResult): string {
    return this.options.speedBonus ? `+${result.points}` : '+1'
  }

  private nextQuestion() {
    this.setTypedPanel(null)
    for (const choice of this.choices) {
      this.tweens.killTweensOf(choice.container)
      choice.container.destroy()
    }
    this.choices = []
    this.noticeText.setVisible(false)
    this.current++
    if (this.current < this.questions.length) {
      this.showQuestion()
    } else if (this.options.endless) {
      // Endless: go round again in a new order.
      this.round++
      this.current = 0
      this.shuffleOrder()
      this.showQuestion()
    } else {
      this.finish('complete')
    }
  }

  /** A new question order, not starting with the question that just ended the last round. */
  private shuffleOrder() {
    const last = this.order[this.order.length - 1]
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[this.order[i], this.order[j]] = [this.order[j], this.order[i]]
    }
    if (this.order.length > 1 && this.order[0] === last) {
      ;[this.order[0], this.order[1]] = [this.order[1], this.order[0]]
    }
  }

  private finish(reason: FinishReason) {
    this.setTypedPanel(null)
    const total = this.total()
    this.locked = true
    this.stopClock()
    this.stopMusic()
    playSound('finish')
    this.showFinish(total, reason)
    const perfect = reason === 'complete' && this.score === total
    this.juice.setCombo(0, 0, null)
    this.juice.play(effectPlan(perfect ? 'perfect' : 'level-complete', 0, this.calm), {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT,
    })
    emitGameEvent('game-complete', { score: this.score, total, points: this.points })
  }
}
