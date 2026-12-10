import type { GameObjects } from 'phaser'
import {
  addAmbientBubbles,
  addHud,
  addPromptPanel,
  buildAtlas,
  HUD_COMBO_AT,
  KIT,
  paintSea,
} from '@/games/shared/art'
import type { Hud } from '@/games/shared/art'
import { gameFont, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { BUBBLE_SPEED, stageOf } from '@/games/shared/twists'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 80, width: 720, height: 110, depth: 6 }

const RADIUS = 78
const RIMS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]
// Bubbles float between these heights, below the prompt and above the score line.
const TOP = 250
const BOTTOM = 480

type Bubble = Choice & { ring: GameObjects.Arc }

/** Multiple-choice "bubble pop": each answer floats up in a bubble; tap the right one to pop it. */
export class BubblePopScene extends QuestionScene<Bubble> {
  static readonly KEY = 'BubblePopScene'

  protected readonly retryMessage = 'Pop it again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud

  constructor() {
    super(BubblePopScene.KEY)
  }

  create() {
    this.atlas = buildAtlas(this, 'bp-atlas', () => {})
    paintSea(this, 'bp-sea', {
      chrome: { prompt: PROMPT },
      top: 0x2cc6da,
      bottom: 0x062c55,
      rays: 1,
      floor: { y: 516, color: 0xf3e3b5 },
      scenery: true,
      seed: 4,
    })
    this.add.image(0, 0, 'bp-sea').setOrigin(0)
    if (!this.calm) addAmbientBubbles(this, this.atlas, 10)

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, 80, '', {
        fontFamily: gameFont(),
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 660 },
      })
      .setOrigin(0.5)
      .setDepth(6)
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(170)

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  protected renderQuestion(question: PlayableQuestion): Bubble[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    const n = question.choices.length
    return question.choices.map((choice, index) =>
      this.createBubble(choice, index, (WIDTH * (index + 1)) / (n + 1)),
    )
  }

  private createBubble(label: string, index: number, x: number): Bubble {
    const ring = this.add
      .circle(0, 0, RADIUS, 0xffffff, 0.92)
      .setStrokeStyle(8, RIMS[index % RIMS.length])
    // A soap-film rainbow just inside the rim, and the shine (the frame's rim sits at 56 of 64 px).
    const film = this.add
      .image(0, 0, this.atlas, KIT.iris)
      .setDisplaySize((RADIUS * 2 * 64) / 56, (RADIUS * 2 * 64) / 56)
    const text = this.add
      .text(0, 2, label, {
        fontFamily: gameFont(),
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
      })
      .setOrigin(0.5)
    // Inside the rim: wide through the middle, or narrower and taller (fitLabel picks).
    fitLabel(text, [
      { width: 124, height: 56 },
      { width: 104, height: 86 },
    ])
    // Alternate start heights so neighbours never line up; start on screen so every answer is tappable.
    const low = index % 2 === 0
    const container = this.add.container(x, low ? BOTTOM : TOP + 60, [
      ring,
      film,
      text,
      ...this.numberBadge(-58, -56, index),
    ])
    const bubble: Bubble = { index, container, ring }
    ring.setInteractive({ useHandCursor: true })
    ring.on('pointerdown', () => this.submit(bubble))
    if (!this.calm) {
      // Drift up and down slowly, with a little sway, so a slow reader never loses an answer.
      // Each stage of the round drifts a little faster (§3.2).
      const speed = BUBBLE_SPEED[stageOf(this.current, this.questions.length)]
      this.tweens.add({
        targets: container,
        y: low ? TOP + 30 : BOTTOM - 20,
        duration: (3800 + index * 600) / speed,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
      this.tweens.add({
        targets: container,
        x: x + 14,
        duration: (1700 + index * 300) / speed,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
    return bubble
  }

  protected dim(chosen: Bubble | null) {
    for (const b of this.choices) b.container.setAlpha(chosen && b !== chosen ? 0.5 : 1)
  }

  private play(bubble: Bubble, plan: EffectPlan, popup?: string) {
    const { container } = bubble
    this.tweens.killTweensOf(container)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: 58, y: -56 },
      popup,
      popupAt: popup ? { x: container.x, y: container.y - RADIUS - 10 } : undefined,
    })
  }

  protected onCorrect(bubble: Bubble, result: AnswerResult, plan: EffectPlan) {
    bubble.ring.setStrokeStyle(12, 0x2ecc71)
    this.play(bubble, plan, this.scoreLabel(result))
    // Popped: after the squash the bubble bursts (not with reduced motion).
    if (this.calm) return
    this.tweens.add({
      targets: bubble.container,
      scale: 1.35,
      alpha: 0,
      duration: 220,
      delay: plan.totalMs - 260,
      ease: 'Quad.easeOut',
    })
  }

  protected onWrong(bubble: Bubble, plan: EffectPlan) {
    bubble.ring.setFillStyle(0xffd6d7, 0.95).setStrokeStyle(8, 0xe5484d)
    this.play(bubble, plan)
  }

  protected revealCorrect(bubble: Bubble, plan: EffectPlan) {
    bubble.ring.setStrokeStyle(12, 0x2ecc71)
    this.play(bubble, plan)
  }

  protected updateHud() {
    this.hud.setProgress(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}`,
    )
    this.hud.setScore(`Score: ${this.score}`)
  }

  protected showFinish(total: number) {
    this.promptText.setText(this.score / total >= 0.8 ? 'Great job!' : 'Nice try!')
    this.hud.setProgress('All done!')
  }
}
