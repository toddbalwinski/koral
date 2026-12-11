import { Geom } from 'phaser'
import type { GameObjects, Input } from 'phaser'
import {
  addHud,
  addPromptPanel,
  buildAtlas,
  HUD_COMBO_AT,
  KIT,
  mix,
  paint,
  paintChrome,
} from '@/games/shared/art'
import type { Hud } from '@/games/shared/art'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import { artKey, loadArt } from '@/games/shared/kenney'
import type { ArtName } from '@/games/shared/kenney'
import { playSound } from '@/games/sound'
import { duckAt, duckLine, duckSpeed, duckValue, SPAWN_MS } from '@/games/target-shoot/gallery'
import type { DuckKind } from '@/games/target-shoot/gallery'
import type { EffectPlan } from '@/games/shared/juice'
import { cosmeticLook } from '@/lib/cosmetics'
import { stageOf, TARGET_SWAY } from '@/games/shared/twists'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 78, width: 640, height: 100, depth: 6 }

const TARGET_Y = 268
const TARGET_RADIUS = 66
/** The stall's rows, back to front: grass, then water the ducks float on, then the front water. */
const GRASS_Y = 372
const WATER_Y = 420
const FRONT_Y = 470
const DUCK_Y = 452
const HUD_TOP = HEIGHT - 48
const DUCK_ART: Record<DuckKind, ArtName> = {
  yellow: 'duckYellow',
  brown: 'duckBrown',
  white: 'duckWhite',
  target: 'duckTarget',
}
const GALLERY_ART: ArtName[] = [
  'galleryWall',
  'curtain',
  'curtainTop',
  'galleryGrass',
  'galleryWaterBack',
  'galleryWaterFront',
  'galleryCloud',
  'galleryTree',
  'stick',
  'duckBack',
  'crosshair',
  ...Object.values(DUCK_ART),
]

const COLOR = {
  navy: 0x062c55,
  teal: 0x1fb5c9,
  coral: 0xff7f6e,
  white: 0xffffff,
  sand: 0xf3d9a4,
  right: 0x2ecc71,
  wrong: 0xe5484d,
}

type Target = Choice & { ring: GameObjects.Arc }

type Duck = { art: GameObjects.Image; kind: DuckKind; live: boolean }

/**
 * Target Shoot: a shooting gallery in the style kids know, with Kenney's stall art. Answer targets
 * stand on sticks behind the grass; tap the right one (or press its number). While a question is
 * open, ducks glide along the water: shoot them for the game's own duck count (a bullseye duck
 * counts 2). Points come from answers alone.
 */
export class TargetShootScene extends QuestionScene<Target> {
  static readonly KEY = 'TargetShootScene'

  protected readonly retryMessage = 'Tap your answer again.'
  private atlas = ''
  private promptText!: GameObjects.Text
  private hud!: Hud
  private crosshair!: GameObjects.Image
  private ducks: Duck[] = []
  private duckCount = 0
  private ducksSent = 0
  private spawnIn = 0
  private over = false
  private duckText!: GameObjects.Text

  constructor() {
    super(TargetShootScene.KEY)
  }

  preload() {
    loadArt(this, GALLERY_ART)
  }

  create() {
    this.ducks = []
    this.duckCount = 0
    this.ducksSent = 0
    this.spawnIn = 600
    this.over = false
    this.atlas = buildAtlas(this, 'ts-atlas', () => {})
    this.drawBackground()

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, PROMPT.y, '', {
        fontFamily: gameFont(),
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        wordWrap: { width: 600 },
      })
      .setOrigin(0.5)
      .setDepth(6)

    this.duckText = this.add
      .text(84, 138, '', {
        fontFamily: gameFont(),
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#062c55',
        backgroundColor: '#fff3d6',
        padding: { x: 10, y: 5 },
      })
      .setDepth(6)
    this.showDucks()
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(150)

    this.createCrosshair()
    this.input.on('pointerdown', (pointer: Input.Pointer) =>
      this.shotRipple(pointer.worldX, pointer.worldY),
    )

    this.start()
  }

  // The combo badge sits on the HUD bar, which is drawn at the effects' depth (just under it).
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  /**
   * The stall: one painted texture for the wooden back wall (with a tree and a cloud cut-out) and the
   * prompt's shadow, then tile-sprite rows of grass and water and the curtains in front.
   */
  private drawBackground() {
    paint(this, 'ts2-wall', WIDTH, HEIGHT, (ctx) => {
      const img = (name: ArtName) =>
        this.textures.get(artKey(name)).getSourceImage() as HTMLImageElement
      const wall = img('galleryWall')
      for (let x = 0; x < WIDTH; x += wall.width) {
        for (let y = 0; y < HEIGHT; y += wall.height) ctx.drawImage(wall, x, y)
      }
      // Trees at the sides, outside the target columns (4 targets span about x 93-707 of 800), and
      // the cloud in the gap between the prompt and the targets' tops, so nothing hides behind a target.
      ctx.drawImage(img('galleryTree'), 8, 233, 78, 153)
      ctx.drawImage(img('galleryTree'), 716, 243, 74, 143)
      ctx.drawImage(img('galleryCloud'), 590, 138, 110, 54)
      paintChrome(ctx, { prompt: PROMPT })
    })
    this.add.image(0, 0, 'ts2-wall').setOrigin(0)
    const row = (y: number, key: ArtName, depth: number, scale: number) =>
      this.add
        .tileSprite(0, y, WIDTH, HUD_TOP - y, artKey(key))
        .setOrigin(0)
        .setTileScale(scale)
        .setDepth(depth)
    row(GRASS_Y, 'galleryGrass', 2, 0.7)
    row(WATER_Y, 'galleryWaterBack', 3, 0.6)
    row(FRONT_Y, 'galleryWaterFront', 4.2, 0.6).setTilePosition(40, 0)
    // Curtains: a valance along the top and one drape at each side.
    this.add
      .tileSprite(0, 0, WIDTH, 40, artKey('curtainTop'))
      .setOrigin(0)
      .setTileScale(0.64)
      .setDepth(5.5)
    this.add.image(0, 0, artKey('curtain')).setOrigin(0.2, 0).setScale(0.55).setDepth(5.5)
    this.add
      .image(WIDTH, 0, artKey('curtain'))
      .setFlipX(true)
      .setOrigin(0.8, 0)
      .setScale(0.55)
      .setDepth(5.5)
  }

  private createCrosshair() {
    // A crosshair cosmetic only changes its color (game-design §12).
    const color =
      (cosmeticLook(this.options.cosmetics, 'target-cursor')?.color as number) ?? COLOR.white
    this.crosshair = this.add
      .image(-100, -100, artKey('crosshair'))
      .setScale(0.6)
      .setTint(color)
      .setDepth(10)

    this.input.setDefaultCursor('none')
    this.input.on('pointermove', (pointer: Input.Pointer) => {
      this.crosshair.setPosition(pointer.worldX, pointer.worldY)
    })
  }

  // Ducks --------------------------------------------------------------------------------

  update(_time: number, delta: number) {
    if (this.over) return
    if (!this.locked) {
      this.spawnIn -= delta
      if (this.spawnIn <= 0) {
        this.spawnIn = SPAWN_MS
        this.sendDuck()
      }
    }
    const dx = (duckSpeed(stageOf(this.current, this.questions.length)) * delta) / 1000
    for (const duck of this.ducks) {
      if (!duck.live) continue
      duck.art.x += dx
      if (duck.art.x > WIDTH + 60) {
        duck.live = false
        duck.art.setVisible(false)
      }
    }
  }

  private sendDuck() {
    const kind = duckAt(this.ducksSent++)
    let duck = this.ducks.find((d) => !d.live && !d.art.visible)
    if (!duck) {
      const art = this.add.image(0, 0, artKey('duckYellow')).setDepth(3.5)
      const made: Duck = { art, kind, live: false }
      art.setInteractive({ useHandCursor: false, pixelPerfect: false })
      art.on('pointerdown', () => this.shootDuck(made))
      this.ducks.push(made)
      duck = made
    }
    duck.kind = kind
    duck.live = true
    this.tweens.killTweensOf(duck.art)
    duck.art
      .setTexture(artKey(DUCK_ART[kind]))
      .setScale(0.62)
      .setAngle(0)
      .setAlpha(1)
      .setPosition(-60, DUCK_Y)
      .setVisible(true)
    if (!this.calm) {
      this.tweens.add({
        targets: duck.art,
        angle: { from: -4, to: 4 },
        duration: 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
  }

  private shootDuck(duck: Duck) {
    if (!duck.live || this.over) return
    duck.live = false
    this.duckCount += duckValue(duck.kind)
    this.showDucks()
    playSound('click')
    this.tweens.killTweensOf(duck.art)
    duck.art.setTexture(artKey('duckBack'))
    if (this.calm) {
      duck.art.setVisible(false)
      return
    }
    // The duck flips down behind the front water, like a knocked-over gallery duck.
    this.tweens.add({
      targets: duck.art,
      y: DUCK_Y + 50,
      scaleY: 0.2,
      duration: 260,
      ease: 'Quad.easeIn',
      onComplete: () => duck.art.setVisible(false),
    })
  }

  private showDucks() {
    this.duckText.setText(`Ducks: ${this.duckCount}`)
  }

  private shotRipple(x: number, y: number) {
    if (this.calm) return
    const ripple = this.add.circle(x, y, 10).setStrokeStyle(4, COLOR.white).setDepth(9)
    this.tweens.add({
      targets: ripple,
      scale: 3,
      alpha: 0,
      duration: 300,
      onComplete: () => ripple.destroy(),
    })
  }

  protected renderQuestion(question: PlayableQuestion): Target[] {
    this.promptText.setText(question.prompt)
    this.updateHud()
    const count = question.choices.length
    return question.choices.map((choice, index) => {
      const x = (WIDTH * (index + 1)) / (count + 1)
      return this.createTarget(x, TARGET_Y, choice, index)
    })
  }

  private createTarget(x: number, y: number, label: string, index: number): Target {
    const r = TARGET_RADIUS
    // A target cosmetic only changes the ring colors (game-design §12).
    const look = cosmeticLook(this.options.cosmetics, 'target-rings')
    const outer = (look?.outer as number) ?? COLOR.coral
    const inner = (look?.inner as number) ?? COLOR.white
    // A darker lip under the face makes the target look raised; the gloss lights it.
    const lip = this.add.circle(0, 6, r, mix(outer, 0x000000, 0.35))
    const ring = this.add.circle(0, 0, r, outer).setStrokeStyle(4, COLOR.white)
    const rings = [
      this.add.circle(0, 0, r * 0.82, inner),
      this.add.circle(0, 0, r * 0.66, outer),
      this.add.circle(0, 0, r * 0.5, inner),
    ]
    const gloss = this.add.image(0, 0, this.atlas, KIT.gloss).setDisplaySize(r * 2, r * 2)
    const text = this.add
      .text(0, 0, label, {
        fontFamily: gameFont(),
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
    // Inside the white ring (r * 0.82): wide through the middle, or narrower and taller.
    fitLabel(text, [
      { width: r * 1.45, height: r * 0.66 },
      { width: r * 1.2, height: r },
    ])

    const stick = this.add
      .image(0, r - 8, artKey('stick'))
      .setOrigin(0.5, 0)
      .setScale(0.9, 1.6)
    const container = this.add
      .container(x, y, [
        stick,
        lip,
        ring,
        ...rings,
        gloss,
        text,
        ...this.numberBadge(-r * 0.75, -r * 0.75, index),
      ])
      .setScale(0)
      .setDepth(1)
    const target: Target = { index, container, ring }

    // Shapes use a top-left local origin, so the hit circle is centred at (r, r).
    ring.setInteractive(new Geom.Circle(r, r, r), Geom.Circle.Contains)
    ring.on('pointerover', () => !this.locked && container.setScale(1.08))
    ring.on('pointerout', () => !this.locked && container.setScale(1))
    ring.on('pointerdown', () => this.submit(target))

    this.tweens.add({
      targets: container,
      scale: 1,
      duration: this.calm ? 150 : 350,
      delay: index * 90,
      ease: 'Back.easeOut',
    })
    if (this.calm) return target
    // Later in the round the targets sway sideways too (§3.2).
    const sway = TARGET_SWAY[stageOf(this.current, this.questions.length)]
    if (sway) {
      this.tweens.add({
        targets: container,
        x: x + (index % 2 === 0 ? sway : -sway),
        duration: 1600 + index * 200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
    this.tweens.add({
      targets: container,
      y: y - 14,
      duration: 1100 + index * 140,
      delay: index * 120,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
    return target
  }

  protected dim(chosen: Target | null) {
    for (const t of this.choices) t.container.setAlpha(chosen && t !== chosen ? 0.5 : 1)
  }

  protected onCorrect(target: Target, result: AnswerResult, plan: EffectPlan) {
    const { container } = target
    this.tweens.killTweensOf(container)
    target.ring.setStrokeStyle(10, COLOR.right)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: TARGET_RADIUS * 0.75, y: -TARGET_RADIUS * 0.75 },
      popup: this.scoreLabel(result),
      popupAt: { x: container.x, y: container.y - 90 },
    })
  }

  protected onWrong(target: Target, plan: EffectPlan) {
    const { container } = target
    target.ring.setFillStyle(COLOR.wrong)
    this.tweens.killTweensOf(container)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: TARGET_RADIUS * 0.75, y: -TARGET_RADIUS * 0.75 },
    })
  }

  protected revealCorrect(target: Target, plan: EffectPlan) {
    const { container } = target
    target.ring.setStrokeStyle(10, COLOR.right)
    this.tweens.killTweensOf(container)
    this.juice.play(plan, {
      x: container.x,
      y: container.y,
      target: container,
      badgeIn: container,
      badgeAt: { x: TARGET_RADIUS * 0.75, y: -TARGET_RADIUS * 0.75 },
    })
  }

  protected updateHud() {
    this.hud.setProgress(`Question ${this.current + 1} of ${this.questions.length}`)
    this.hud.setScore(`Score: ${this.score}`)
  }

  protected showFinish(total: number) {
    this.over = true
    for (const duck of this.ducks) {
      duck.live = false
      duck.art.setVisible(false)
    }
    const great = this.score / total >= 0.8
    this.promptText.setText(
      `${great ? 'Great job!' : 'Nice try!'} ${duckLine(this.duckCount)} hit.`,
    )
    this.hud.setProgress('All done!')

    // The score, stars, and buttons are on the end screen (React, game-design §7).
    this.input.setDefaultCursor('default')
    this.crosshair.setVisible(false)
  }
}
