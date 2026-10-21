import { Scene, Scenes } from 'phaser'
import type { GameObjects } from 'phaser'
import { emitGameEvent, onGameEvent } from '@/games/EventBus'
import type { AnswerResult, PlayableQuestion, PlayableQuestionSet } from '@/lib/types'

const WIDTH = 800
const HEIGHT = 600
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif'

export type ReefRunnerData = {
  questionSet: PlayableQuestionSet
}

/**
 * Placeholder for Reef Runner: one tappable lane per choice. Follows the same
 * EventBus contract as TargetShootScene; the reef, turtle, and gates come next.
 */
export class ReefRunnerScene extends Scene {
  static readonly KEY = 'ReefRunnerScene'

  private questions: PlayableQuestion[] = []
  private current = 0
  private score = 0
  private locked = true
  private awaiting = false
  private lanes: GameObjects.Text[] = []
  private promptText!: GameObjects.Text

  constructor() {
    super(ReefRunnerScene.KEY)
  }

  init(data: ReefRunnerData) {
    this.questions = data.questionSet.questions
    this.current = 0
    this.score = 0
    this.locked = true
    this.awaiting = false
    this.lanes = []
  }

  create() {
    this.promptText = this.add
      .text(WIDTH / 2, 90, '', {
        fontFamily: FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffffff',
        align: 'center',
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5)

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

    this.showQuestion()
    emitGameEvent('current-scene-ready', this)
  }

  private showQuestion() {
    const question = this.questions[this.current]
    this.promptText.setText(question.prompt)
    const count = question.choices.length
    this.lanes = question.choices.map((choice, index) =>
      this.add
        .text((WIDTH * (index + 0.5)) / count, HEIGHT / 2, choice, {
          fontFamily: FONT,
          fontSize: '30px',
          color: '#062c55',
          backgroundColor: '#ffffff',
          padding: { x: 12, y: 8 },
        })
        .setOrigin(0.5)
        .setInteractive()
        .on('pointerdown', () => this.choose(index)),
    )
    this.locked = false
  }

  private choose(index: number) {
    if (this.locked) return
    this.locked = true
    this.awaiting = true
    emitGameEvent('answer', { questionId: this.questions[this.current].id, choiceIndex: index })
  }

  private isAwaiting(questionId: string): boolean {
    return this.awaiting && this.questions[this.current]?.id === questionId
  }

  private handleResult(result: AnswerResult) {
    if (!this.isAwaiting(result.questionId)) return
    this.awaiting = false
    if (result.isCorrect) this.score++
    emitGameEvent('score-changed', {
      score: this.score,
      answered: this.current + 1,
      total: this.questions.length,
    })
    for (const lane of this.lanes) lane.destroy()
    this.current++
    if (this.current < this.questions.length) {
      this.showQuestion()
    } else {
      this.promptText.setText(`You got ${this.score} of ${this.questions.length}!`)
      emitGameEvent('game-complete', { score: this.score, total: this.questions.length })
    }
  }

  private handleFailed(questionId: string) {
    if (!this.isAwaiting(questionId)) return
    this.awaiting = false
    this.locked = false
  }
}
