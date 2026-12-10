import type { GameObjects, Input, Physics, Tweens } from 'phaser'
import {
  ART,
  FLAG,
  flagKey,
  HAND_TIP,
  paintPufferLaunch,
  PAD,
  PIECES,
  SLING,
} from '@/games/puffer-launch/art'
import {
  aimedTarget,
  arcPoint,
  clampPull,
  demoPose,
  DEMO_MS,
  FLOOR_H,
  flightMs,
  flightPeak,
  landingVelocity,
  layoutSlots,
  msUntil,
  pickLayout,
  PULL_DIR,
  pullToward,
} from '@/games/puffer-launch/launch'
import type { LayoutKind, Slot } from '@/games/puffer-launch/launch'
import { markTutorialSeen, tutorialSeen } from '@/games/puffer-launch/tutorial'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import { fitLabel } from '@/games/shared/fitLabel'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'

type Point = { x: number; y: number }

const RIMS = [0xff7f6e, 0xffc94d, 0x8f7bff, 0x4fd1a5]
/** The line the castles stand on (and the physics floor). */
const GROUND_Y = 490
/** The puffer rests in the sling, which stands on its rock at the left. */
const REST = { x: 128, y: 418 }
const SLING_AT = { x: REST.x - SLING.w / 2, y: GROUND_Y + 10 - SLING.h }
const PRONGS = SLING.tips.map((tip) => ({ x: SLING_AT.x + tip.x, y: SLING_AT.y + tip.y }))
/** A press this close to the resting puffer starts a pull. */
const GRAB_RADIUS = 70
const DOTS = 11
/** How long knocked pieces take to fade when the next question comes. */
const FADE_MS = 160
/** The puffer puffs up this much in flight; its physics body is a circle this big. */
const FLIGHT_SCALE = 1.15
const PUFFER_RADIUS = 17
/** Castle layout, relative to the castle's foot on the ground line. */
const KEEP_Y = -PIECES.keep.h / 2
const TOWER_Y = -PIECES.keep.h - PIECES.tower.h / 2
const CUBE_Y = -PIECES.keep.h - PIECES.tower.h - PIECES.cube.h / 2
const CUBE_XS = [-20, 0, 20]
const FLAG_FOOT = CUBE_Y - PIECES.cube.h / 2
/** The answer sign stands in the sand in front of its castle. */
const SIGN_TOP = 8
const SIGN_W = 114
/** Signs on the face of a tower floor or a step block, and how small their text may get. */
const FLOOR_SIGN = { w: 116, h: 44 }
const BLOCK_SIGN = { w: 96, h: 44 }
const MIN_LABEL_SCALE = 0.8
/** The puffer strikes the tower's left side. */
const HIT_DX = -(PIECES.tower.w / 2 + PUFFER_RADIUS * FLIGHT_SCALE)
const HIT_Y = GROUND_Y + TOWER_Y
const LABEL_STYLE = { fontSize: '26px', fontStyle: 'bold', color: '#062c55', align: 'center' }
const DEPTH = { shadow: 1.5, castle: 2, debris: 2.5, band: 3, puffer: 3.5, prompt: 6, tutorial: 8 }

/**
 * One answer to hit: a whole sandcastle (row layout), or one floor of a tower or one block on
 * the steps, its answer on a sign across its face.
 */
type Castle = Choice & {
  kind: 'castle' | 'floor'
  plate: GameObjects.Rectangle
  /** A castle's tower, battlements and flag: these break off and tumble when it's hit. */
  blocks: GameObjects.Image[]
  rim: number
  /** Static physics stand-ins: a castle's keep, tower, battlements; a floor's own block. */
  bodies: MatterJS.BodyType[]
  /** Where the container stands, where the puffer strikes it, and its block (floors). */
  home: Point
  hit: Point
  size: { w: number; h: number }
  column: number
  level: number
  badgeAt: Point
  popupAt: Point
}

/** A floor knocked loose: its container follows its physics body. */
type Loose = { body: MatterJS.BodyType; container: GameObjects.Container }

type Tutorial = {
  objects: GameObjects.GameObject[]
  hand: GameObjects.Image
  ghost: GameObjects.Image
  loop: Tweens.Tween | null
}

/**
 * Multiple-choice "puffer launch": each answer is a sandcastle far across the sand, its answer on
 * a sign in front. Pull the puffer fish back in the coral sling and let go; the harder the pull,
 * the farther it flies, always landing on exactly one castle. Taps on a castle and keys 1-4
 * launch straight at it; ← → aim and Space launches. The answer is sent at launch, and the hit's
 * feedback waits for the puffer to land. On landing the physics world takes over: a right answer
 * knocks the castle's top off and it tumbles; a wrong one holds, and the puffer bounces off.
 * The first time on a device, a short demo shows how to pull and let go.
 */
export class PufferLaunchScene extends QuestionScene<Castle> {
  static readonly KEY = 'PufferLaunchScene'

  protected readonly retryMessage = 'Launch it again.'
  private promptText!: GameObjects.Text
  private hudText!: GameObjects.Text
  private puffer!: GameObjects.Image
  private shadow!: GameObjects.Ellipse
  private band!: GameObjects.Graphics
  private dots: GameObjects.Image[] = []
  private trail: GameObjects.Image[] = []
  private trailNext = 0
  private trailAt = 0
  private flight: Tweens.Tween | null = null
  /** When (scene time) the puffer lands; 0 when nothing is flying. */
  private landsAt = 0
  /** The puffer's speed as it lands, handed to the physics world. */
  private landing: Point = { x: 0, y: 0 }
  private aiming = false
  private aimIndex: number | null = null
  /** This question's layout and its answers' places (index order). */
  private layout: LayoutKind = 'row'
  private slots: Slot[] = []
  /** Plain sand blocks the steps stand on (this question only). */
  private scenery: GameObjects.Image[] = []
  private loose: Loose[] = []
  /** Measures answer labels, to choose a layout their signs fit. */
  private ruler!: GameObjects.Text
  /** "Pull lower to fly higher!", the first time a game has answers stacked up. */
  private hint!: GameObjects.Text
  private hinted = false
  /** Arcade questions drawn so far (typed ones are answered in React's panel, not here). */
  private drawn = 0
  /** The physics puffer after a hit, and the pieces knocked off castles. */
  private flyer: Physics.Matter.Image | null = null
  private debris: Physics.Matter.Image[] = []
  private statics: MatterJS.BodyType[] = []
  private tutorial: Tutorial | null = null
  private tutorialOffered = false

  constructor() {
    super({
      key: PufferLaunchScene.KEY,
      physics: { default: 'matter', matter: { gravity: { x: 0, y: 1.6 }, enableSleeping: true } },
    })
  }

  create() {
    this.dots = []
    this.trail = []
    this.debris = []
    this.statics = []
    this.scenery = []
    this.loose = []
    this.hinted = false
    this.drawn = 0
    this.flyer = null
    this.tutorial = null
    this.tutorialOffered = false
    paintPufferLaunch(this, { width: WIDTH, height: HEIGHT, ground: GROUND_Y }, RIMS)

    this.add.image(0, 0, ART.lagoon).setOrigin(0)
    this.createAmbience()
    // The sand floor and the screen's sides, for whatever gets knocked about.
    this.matter.add.rectangle(WIDTH / 2, GROUND_Y + 40, WIDTH + 400, 80, { isStatic: true })
    this.matter.add.rectangle(-20, HEIGHT / 2, 40, HEIGHT * 3, { isStatic: true })
    this.matter.add.rectangle(WIDTH + 20, HEIGHT / 2, 40, HEIGHT * 3, { isStatic: true })

    this.add
      .image(REST.x, GROUND_Y + 10, ART.sling)
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.castle)
    this.shadow = this.add.ellipse(REST.x, GROUND_Y + 6, 44, 10, 0x000000, 0.16)
    this.shadow.setDepth(DEPTH.shadow)
    this.band = this.add.graphics().setDepth(DEPTH.band)
    this.puffer = this.add.image(REST.x, REST.y, ART.puffer).setDepth(DEPTH.puffer)
    for (let i = 0; i < DOTS; i++) {
      this.dots.push(this.add.image(0, 0, ART.bubble).setDepth(DEPTH.band).setVisible(false))
    }
    for (let i = 0; i < 8; i++) {
      this.trail.push(this.add.image(0, 0, ART.bubble).setDepth(DEPTH.band).setVisible(false))
    }

    this.add
      .rectangle(WIDTH / 2, 80, 720, 110, 0xfffaf0)
      .setRounded(28)
      .setStrokeStyle(5, 0xe2b85c)
      .setDepth(DEPTH.prompt)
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
      .setDepth(DEPTH.prompt)
    this.hudText = this.add
      .text(WIDTH / 2, HEIGHT - 16, '', {
        fontFamily: gameFont(),
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#062c55',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.prompt)
    this.ruler = this.add
      .text(0, 0, '', { fontFamily: gameFont(), ...LABEL_STYLE })
      .setVisible(false)
    this.hint = this.add
      .text(REST.x + 20, 300, 'Pull lower\nto fly higher!', {
        fontFamily: gameFont(),
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#062c55',
        align: 'center',
        backgroundColor: '#fff3d6',
        padding: { x: 12, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.prompt)
      .setVisible(false)
    this.createNotice(170)
    this.setUpInput()

    this.start()
  }

  update() {
    // The shadow follows the puffer while the physics world bounces it about, and loose floors
    // follow their bodies.
    if (this.flyer?.active) this.placeShadow(this.flyer.x, this.flyer.y)
    for (const { body, container } of this.loose) {
      if (container.active)
        container.setPosition(body.position.x, body.position.y).setRotation(body.angle)
    }
  }

  protected juiceLayout() {
    return { depth: 4, comboAt: { x: 84, y: HEIGHT - 26 } }
  }

  /** Sun rays and a few rising bubbles; left out with reduced motion. */
  private createAmbience() {
    const rays = [
      [150, 0.22],
      [420, 0.3],
      [660, 0.2],
    ]
    for (const [x, alpha] of rays) {
      const ray = this.add.image(x, -30, ART.beam).setOrigin(0.5, 0).setAngle(14).setAlpha(alpha)
      if (!this.calm) {
        this.tweens.add({
          targets: ray,
          alpha: alpha * 0.45,
          duration: 2600 + x * 3,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        })
      }
    }
    if (this.calm) return
    for (let i = 0; i < 5; i++) {
      const bubble = this.add.image(0, 0, ART.bubble).setAlpha(0.6).setScale(0.6)
      const rise = () => bubble.setPosition(40 + Math.random() * (WIDTH - 80), GROUND_Y - 10)
      rise()
      this.tweens.add({
        targets: bubble,
        y: 200,
        alpha: 0,
        duration: 6000 + i * 900,
        delay: i * 1300,
        repeat: -1,
        onRepeat: rise,
      })
    }
  }

  private setUpInput() {
    const keyboard = this.input.keyboard
    if (keyboard) {
      keyboard.addCapture('LEFT,RIGHT,UP,SPACE')
      keyboard.on('keydown', (event: KeyboardEvent) => {
        if (event.repeat || this.locked || this.tutorial) return
        if (event.code === 'ArrowLeft' || event.code === 'KeyA') this.aimStep(-1)
        if (event.code === 'ArrowRight' || event.code === 'KeyD') this.aimStep(1)
        if (['Space', 'Enter', 'ArrowUp', 'KeyW'].includes(event.code)) this.launchAimed()
      })
      // On key up, so the same press doesn't also skip the "Ready?" that follows.
      keyboard.on('keyup', (event: KeyboardEvent) => {
        if (this.tutorial && ['Space', 'Enter'].includes(event.code)) this.endTutorial()
      })
    }
    // Pull the puffer back and let go. Taps on a castle answer too (see createCastle).
    this.input.on('pointerdown', (pointer: Input.Pointer) => {
      if (this.locked) return
      this.aiming = Math.hypot(pointer.x - REST.x, pointer.y - REST.y) < GRAB_RADIUS
    })
    this.input.on('pointermove', (pointer: Input.Pointer) => {
      if (!this.aiming || !pointer.isDown) return
      if (this.locked) return this.cancelAim()
      const pull = clampPull(pointer.x - REST.x, pointer.y - REST.y)
      this.showAim(pull, aimedTarget(pull.x, pull.y, this.slots))
    })
    this.input.on('pointerup', () => {
      if (!this.aiming) return
      this.aiming = false
      this.launchAimed()
    })
  }

  /** ← →: aim one answer over (from no aim, → starts at the first). */
  private aimStep(step: number) {
    const count = this.slots.length
    const index =
      this.aimIndex === null
        ? step > 0
          ? 0
          : count - 1
        : Math.max(0, Math.min(count - 1, this.aimIndex + step))
    this.showAim(pullToward(index, this.slots), index)
  }

  /** Moves the puffer to the pull, stretches the band and previews the flight with bubbles. */
  private showAim(pull: Point, index: number | null) {
    this.aimIndex = index
    this.puffer.setPosition(REST.x + pull.x, REST.y + pull.y)
    this.placeShadow(this.puffer.x, this.puffer.y)
    this.drawBand(true)
    for (const castle of this.choices) {
      const aimed = castle.index === index
      castle.plate.setStrokeStyle(aimed ? 8 : 5, aimed ? 0x062c55 : castle.rim)
    }
    const target = index === null ? null : this.hitPoint(index)
    const peak = target ? flightPeak(this.puffer, target) : 0
    this.dots.forEach((dot, i) => {
      if (!target) return dot.setVisible(false)
      const t = (i + 1) / (DOTS + 1)
      const at = arcPoint(this.puffer, target, peak, t)
      dot
        .setPosition(at.x, at.y)
        .setScale(1.35 - 0.6 * t)
        .setAlpha(1)
        .setVisible(true)
    })
  }

  /** Lets go: launches at the aimed castle, or springs back when nothing is aimed at. */
  private launchAimed() {
    const castle = this.choices.find((c) => c.index === this.aimIndex)
    if (castle && !this.locked) this.submit(castle)
    else this.cancelAim()
  }

  private cancelAim() {
    this.aiming = false
    this.aimIndex = null
    this.clearAim()
    if (!this.flight) this.restPuffer()
  }

  private clearAim() {
    for (const dot of this.dots) dot.setVisible(false)
    for (const castle of this.choices) castle.plate.setStrokeStyle(5, castle.rim)
  }

  /** The sling's seaweed band: around the puffer while it's held, straight across once it's gone. */
  private drawBand(holding: boolean) {
    const [a, b] = PRONGS
    const strands = holding
      ? [
          [a, this.puffer],
          [this.puffer, b],
        ]
      : [[a, b]]
    this.band.clear()
    for (const [width, color] of [
      [7, 0x2c6b3a],
      [3, 0x5fb36c],
    ]) {
      this.band.lineStyle(width, color, 1)
      for (const [from, to] of strands) this.band.lineBetween(from.x, from.y, to.x, to.y)
    }
  }

  /** The puffer's shadow on the sand: smaller and fainter the higher it is. */
  private placeShadow(x: number, y: number) {
    const height = Math.max(0, GROUND_Y - y)
    const size = Math.max(0.45, 1 - height / 400)
    this.shadow
      .setPosition(x, GROUND_Y + 6)
      .setScale(size)
      .setAlpha(size)
  }

  /** Back in the sling, breathing gently (still with reduced motion). */
  private restPuffer() {
    this.flight?.stop()
    this.flight = null
    this.tweens.killTweensOf(this.puffer)
    this.puffer.setPosition(REST.x, REST.y).setScale(1).setAlpha(1).setAngle(0).setVisible(true)
    this.placeShadow(REST.x, REST.y)
    this.drawBand(true)
    if (!this.calm) {
      this.tweens.add({
        targets: this.puffer,
        scale: 1.08,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
  }

  private hitPoint(index: number): Point {
    return this.choices.find((c) => c.index === index)?.hit ?? REST
  }

  /** Every answer, however it's chosen, launches the puffer at that castle. */
  protected submit(castle: Castle, elapsedMs = this.elapsedMs()) {
    if (this.locked) return
    super.submit(castle, elapsedMs)
    this.hint.setVisible(false)
    this.launch(castle)
  }

  private launch(castle: Castle) {
    this.aiming = false
    this.aimIndex = null
    this.clearAim()
    this.tweens.killTweensOf(this.puffer)
    this.drawBand(false)
    const from = { x: this.puffer.x, y: this.puffer.y }
    const to = castle.hit
    const peak = flightPeak(from, to)
    const ms = flightMs(Math.hypot(to.x - from.x, to.y - from.y))
    this.landing = landingVelocity(from, to, peak, ms)
    if (this.calm) {
      // Reduced motion: no flight, the puffer is simply there.
      this.puffer.setPosition(to.x, to.y).setScale(FLIGHT_SCALE)
      this.placeShadow(to.x, to.y)
      this.landsAt = this.time.now
      return
    }
    this.landsAt = this.time.now + ms
    this.flight = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Linear',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0
        const at = arcPoint(from, to, peak, t)
        // It puffs up as it flies, spins a little and leaves a trail of bubbles.
        this.puffer
          .setPosition(at.x, at.y)
          .setScale(1 + (FLIGHT_SCALE - 1) * t)
          .setAngle(t * 200)
        this.placeShadow(at.x, at.y)
        this.bubbleTrail(at.x, at.y)
      },
      onComplete: () => {
        this.flight = null
      },
    })
  }

  /** One bubble from a small pool every few frames, rising and fading behind the puffer. */
  private bubbleTrail(x: number, y: number) {
    if (this.time.now - this.trailAt < 45) return
    this.trailAt = this.time.now
    const bubble = this.trail[this.trailNext]
    this.trailNext = (this.trailNext + 1) % this.trail.length
    this.tweens.killTweensOf(bubble)
    bubble.setPosition(x, y).setScale(0.5).setAlpha(0.85).setVisible(true)
    this.tweens.add({
      targets: bubble,
      y: y - 24,
      scale: 0.9,
      alpha: 0,
      duration: 420,
      onComplete: () => bubble.setVisible(false),
    })
  }

  /** Runs `then` once the puffer has landed (at once with reduced motion or after a timeout). */
  private onLanding(then: () => void) {
    const wait = msUntil(this.landsAt, this.time.now)
    if (wait === 0) then()
    else this.time.delayedCall(wait, then)
  }

  /** Hands the puffer to the physics world, moving as it was when it landed. */
  private releasePuffer() {
    this.puffer.setVisible(false)
    const flyer = this.matter.add.image(this.puffer.x, this.puffer.y, ART.puffer, undefined, {
      shape: { type: 'circle', radius: PUFFER_RADIUS },
      restitution: 0.3,
      friction: 0.05,
      frictionAir: 0.004,
      density: 0.006,
    })
    flyer.setScale(this.puffer.scaleX).setAngle(this.puffer.angle).setDepth(DEPTH.puffer)
    flyer.setVelocity(this.landing.x, this.landing.y).setAngularVelocity(0.12)
    this.flyer = flyer
  }

  /** A hit on the right answer: a castle's top breaks off, or a floor is knocked out. */
  private knockDown(castle: Castle) {
    if (castle.kind === 'floor') this.knockOut(castle)
    else this.knockTopOff(castle)
  }

  /**
   * A floor is knocked out of its column, and every floor above it loses its support and
   * comes down: each becomes a physics body that its container (sign and all) follows.
   */
  private knockOut(floor: Castle) {
    const falling = this.choices.filter(
      (c) => c.kind === 'floor' && c.column === floor.column && c.level >= floor.level,
    )
    for (const piece of falling) {
      for (const body of piece.bodies) this.matter.world.remove(body)
      piece.bodies = []
      // The struck floor slides out almost without friction (Matter uses the lower of two
      // bodies' friction), so the weight above can't pin it.
      const struck = piece === floor
      const body = this.matter.add.rectangle(
        piece.home.x,
        piece.home.y,
        piece.size.w,
        piece.size.h,
        {
          chamfer: { radius: 4 },
          restitution: 0.15,
          friction: struck ? 0.02 : 0.7,
          frictionStatic: struck ? 0 : 0.5,
          density: 0.002,
        },
      )
      if (struck) {
        // The struck floor is shoved out from under the rest, spinning away from the sling.
        this.matter.body.setVelocity(body, { x: 9 + Math.random() * 2, y: -3 })
        this.matter.body.setAngularVelocity(body, 0.08 + Math.random() * 0.05)
      } else {
        // The floors above get a small off-centre nudge, so they topple as they drop.
        this.matter.body.setVelocity(body, { x: (Math.random() - 0.3) * 2.5, y: 0 })
        this.matter.body.setAngularVelocity(body, (Math.random() - 0.5) * 0.06)
      }
      piece.container.setDepth(DEPTH.debris)
      this.loose.push({ body, container: piece.container })
    }
  }

  /** The castle's top breaks off: each piece becomes a physics body and tumbles. */
  private knockTopOff(castle: Castle) {
    const { container } = castle
    for (const body of castle.bodies.slice(1)) this.matter.world.remove(body)
    castle.bodies = castle.bodies.slice(0, 1)
    for (const block of castle.blocks) {
      block.setVisible(false)
      const centre = {
        x: container.x + block.x + (0.5 - block.originX) * block.width,
        y: container.y + block.y + (0.5 - block.originY) * block.height,
      }
      const piece = this.matter.add.image(centre.x, centre.y, block.texture.key, undefined, {
        shape: { type: 'rectangle', width: block.width - PAD * 2, height: block.height - PAD * 2 },
        chamfer: { radius: 3 },
        restitution: 0.2,
        friction: 0.6,
        density: 0.002,
      })
      piece.setDepth(DEPTH.debris)
      // A little kick of its own, so the top bursts apart rather than sliding off in one lump.
      piece.setVelocity(1 + Math.random() * 3, -2 - Math.random() * 3)
      piece.setAngularVelocity((Math.random() - 0.5) * 0.25)
      this.debris.push(piece)
    }
  }

  /** Clears the last question's physics: knocked pieces sink into the sand and fade. */
  private clearPhysics() {
    for (const body of this.statics) this.matter.world.remove(body)
    this.statics = []
    // Loose floors' containers are the last question's answers, already gone with it.
    for (const { body } of this.loose) this.matter.world.remove(body)
    this.loose = []
    for (const object of this.scenery) object.destroy()
    this.scenery = []
    const gone = this.flyer ? [...this.debris, this.flyer] : this.debris
    this.debris = []
    this.flyer = null
    for (const piece of gone) {
      if (this.calm) {
        piece.destroy()
        continue
      }
      piece.setSensor(true)
      this.tweens.add({
        targets: piece,
        alpha: 0,
        duration: FADE_MS,
        onComplete: () => piece.destroy(),
      })
    }
  }

  protected advance(result: AnswerResult, next: () => void) {
    // The usual pause after a result, counted from the moment the puffer lands.
    const pause = result.isCorrect ? 800 : 1500
    this.time.delayedCall(msUntil(this.landsAt, this.time.now) + pause, () => {
      // Clear this question's pieces whatever comes next (a typed question draws nothing here).
      this.clearPhysics()
      this.hint.setVisible(false)
      next()
    })
  }

  protected retry() {
    // The answer didn't save: back to the sling to launch again.
    this.landsAt = 0
    this.clearFlyer()
    this.restPuffer()
    super.retry()
  }

  private clearFlyer() {
    this.flyer?.destroy()
    this.flyer = null
  }

  /**
   * The first time on this device, a short demo of pulling and letting go comes before the
   * first question's "Ready?" (the question's clock hasn't started, so there's no rush).
   */
  protected beginQuestion() {
    // On the first question drawn here: a typed question is answered in React's panel, which
    // would cover the demo (and its "Got it!") while it kept the game locked.
    if (!this.tutorialOffered && this.choices.length > 0 && !tutorialSeen()) {
      this.tutorialOffered = true
      this.showTutorial()
      return
    }
    if (this.choices.length > 0) this.tutorialOffered = true
    super.beginQuestion()
  }

  private showTutorial() {
    this.locked = true
    const depth = DEPTH.tutorial
    const text = (y: number, value: string, size: number, color = '#062c55') =>
      this.add
        .text(WIDTH / 2, y, value, {
          fontFamily: gameFont(),
          fontSize: `${size}px`,
          fontStyle: 'bold',
          color,
          align: 'center',
          wordWrap: { width: 700 },
        })
        .setOrigin(0.5)
        .setDepth(depth)
    const card = this.add
      .rectangle(WIDTH / 2, 112, 756, 188, 0xfffaf0)
      .setRounded(28)
      .setStrokeStyle(5, 0xff7f6e)
      .setDepth(depth)
    const title = text(50, 'How to play', 30)
    const how = text(
      108,
      'Pull the puffer back and let go.\nPull farther to fly farther, lower to fly higher!',
      26,
    )
    const other = text(
      172,
      'Or tap a castle, press 1–4, or aim with ← → and press Space.',
      19,
      '#245078',
    )
    const button = this.add
      .rectangle(WIDTH / 2, 258, 236, 64, 0xff7f6e)
      .setRounded(32)
      .setStrokeStyle(4, 0xffffff)
      .setDepth(depth)
      .setInteractive({ useHandCursor: true })
    const label = text(258, 'Got it!', 30, '#ffffff')
    // On release, so the press doesn't also skip the "Ready?" that follows.
    button.on('pointerup', () => this.endTutorial())
    const hand = this.add
      .image(REST.x, REST.y, ART.hand)
      .setOrigin(HAND_TIP.x, HAND_TIP.y)
      .setDepth(depth)
    const ghost = this.add.image(0, 0, ART.puffer).setDepth(DEPTH.puffer).setVisible(false)
    this.tutorial = {
      objects: [card, title, how, other, button, label, hand, ghost],
      hand,
      ghost,
      loop: null,
    }
    // The first question is always a row: pull a little for the nearest castle, more for the last.
    const count = this.slots.length
    const length = (index: number) => Math.hypot(...Object.values(pullToward(index, this.slots)))
    const pulls = [length(0), length(count - 1)] as const
    if (this.calm) {
      // Reduced motion: one still picture, pulled back and aimed at the far castle.
      this.showDemo(demoPose(3000, ...pulls), count)
      return
    }
    this.tutorial.loop = this.tweens.addCounter({
      from: 0,
      to: DEMO_MS,
      duration: DEMO_MS,
      repeat: -1,
      onUpdate: (tween) => this.showDemo(demoPose(tween.getValue() ?? 0, ...pulls), count),
    })
  }

  private showDemo(pose: ReturnType<typeof demoPose>, count: number) {
    if (!this.tutorial) return
    const { hand, ghost } = this.tutorial
    hand
      .setPosition(REST.x + pose.hand.x, REST.y + pose.hand.y)
      .setAlpha(pose.hand.alpha)
      .setScale(pose.hand.pressed ? 0.9 : 1)
    if (pose.pull === null) {
      this.clearAim()
      this.aimIndex = null
      this.puffer.setPosition(REST.x, REST.y)
      this.placeShadow(REST.x, REST.y)
      this.drawBand(pose.flight === null)
    } else {
      const pull = { x: PULL_DIR.x * pose.pull, y: PULL_DIR.y * pose.pull }
      this.showAim(pull, aimedTarget(pull.x, pull.y, this.slots))
    }
    // While the demo puffer flies, the sling is empty.
    this.puffer.setVisible(pose.flight === null)
    if (pose.flight === null) {
      ghost.setVisible(false)
    } else {
      const longPull = pullToward(count - 1, this.slots)
      const from = { x: REST.x + longPull.x, y: REST.y + longPull.y }
      const to = this.hitPoint(count - 1)
      const at = arcPoint(from, to, flightPeak(from, to), pose.flight.t)
      ghost
        .setPosition(at.x, at.y)
        .setAngle(pose.flight.t * 200)
        .setAlpha(pose.flight.alpha)
        .setVisible(true)
    }
  }

  private endTutorial() {
    if (!this.tutorial) return
    markTutorialSeen()
    this.tutorial.loop?.stop()
    for (const object of this.tutorial.objects) object.destroy()
    this.tutorial = null
    this.aimIndex = null
    this.clearAim()
    this.restPuffer()
    super.beginQuestion()
  }

  protected renderQuestion(question: PlayableQuestion): Castle[] {
    this.clearPhysics()
    this.promptText.setText(question.prompt)
    this.updateHud()
    // Counted in questions drawn here, so the first one (the tutorial's) is always a row.
    this.layout = pickLayout(this.drawn++, this.labelsFit(question.choices))
    this.slots = layoutSlots(this.layout, question.choices.length, GROUND_Y)
    this.landsAt = 0
    this.aiming = false
    this.aimIndex = null
    for (const dot of this.dots) dot.setVisible(false)
    this.restPuffer()
    const castles = question.choices.map((choice, index) =>
      this.layout === 'row'
        ? this.createCastle(choice, index, this.slots[index])
        : this.createFloor(choice, index, this.slots[index]),
    )
    // The first time a game stacks its answers up, a hint says how to reach the high ones.
    if (this.layout !== 'row' && !this.hinted) {
      this.hinted = true
      this.hint.setVisible(true)
    }
    if (!this.calm) {
      // Everything rises into place, one answer after another (signs never squash).
      const rise = (
        object: GameObjects.Container | GameObjects.Image,
        y: number,
        delay: number,
      ) => {
        object.setY(y + 24).setAlpha(0)
        this.tweens.add({
          targets: object,
          y,
          alpha: 1,
          duration: 260,
          // After the last question's pieces have faded (see clearPhysics).
          delay: FADE_MS + delay,
          ease: 'Back.easeOut',
        })
      }
      castles.forEach((castle, i) => rise(castle.container, castle.home.y, i * 60))
      for (const block of this.scenery) rise(block, block.getData('homeY') as number, 0)
    }
    return castles
  }

  /** Which layouts have room for these answers on their signs (a row always does). */
  private labelsFit(labels: string[]): Record<LayoutKind, boolean> {
    // Measured as the sign will show it (fitLabel: one line or wrapped, never cut).
    const fits = (sign: { w: number; h: number }) =>
      labels.every(
        (label) =>
          fitLabel(this.ruler.setText(label), { width: sign.w - 12, height: sign.h - 4 }) >=
          MIN_LABEL_SCALE,
      )
    return { row: true, tower: fits(FLOOR_SIGN), steps: fits(BLOCK_SIGN) }
  }

  /** The answer's text; fitLabel() then sizes it to its sign without ever cutting it. */
  private label(value: string) {
    return this.add.text(0, 0, value, { fontFamily: gameFont(), ...LABEL_STYLE }).setOrigin(0.5)
  }

  /** A bucket-built sandcastle with its answer on a sign in the sand in front. */
  private createCastle(label: string, index: number, slot: Slot): Castle {
    const rim = RIMS[index % RIMS.length]
    const { x } = slot
    const shadow = this.add.ellipse(0, 2, 116, 14, 0x000000, 0.14)
    const keep = this.add.image(0, KEEP_Y, ART.keep)
    const tower = this.add.image(0, TOWER_Y, ART.tower)
    const cubes = CUBE_XS.map((dx) => this.add.image(dx, CUBE_Y, ART.cube))
    const flag = this.add.image(0, FLAG_FOOT, flagKey(rim)).setOrigin(FLAG.poleX / FLAG.w, 1)

    // A short sign when the answer reads well on one line; otherwise a taller one with the answer
    // wrapped (fitLabel never cuts a word or a line).
    const text = this.label(label)
    let signH = 48
    if (fitLabel(text, { width: SIGN_W - 12, height: signH - 8 }, 1) < 0.85) {
      signH = 70
      fitLabel(text, { width: SIGN_W - 12, height: signH - 8 })
    }
    const signY = SIGN_TOP + signH / 2
    text.setPosition(0, signY)
    const posts = [-34, 34].map((dx) =>
      this.add.rectangle(dx, SIGN_TOP + signH + 4, 7, 12, 0x8a5a2b),
    )
    const plate = this.add
      .rectangle(0, signY, SIGN_W, signH, 0xfffaf0)
      .setRounded(12)
      .setStrokeStyle(5, rim)

    const blocks = [tower, ...cubes, flag]
    const container = this.add
      .container(x, GROUND_Y, [
        shadow,
        keep,
        ...blocks,
        ...posts,
        plate,
        text,
        ...this.numberBadge(-SIGN_W / 2 + 4, SIGN_TOP, index),
      ])
      .setDepth(DEPTH.castle)
    const bodies = [
      this.staticBox(x, GROUND_Y + KEEP_Y, PIECES.keep.w, PIECES.keep.h),
      this.staticBox(x, GROUND_Y + TOWER_Y, PIECES.tower.w, PIECES.tower.h),
      this.staticBox(x, GROUND_Y + CUBE_Y, 54, PIECES.cube.h),
    ]
    const castle: Castle = {
      index,
      kind: 'castle',
      container,
      plate,
      blocks,
      rim,
      bodies,
      home: { x, y: GROUND_Y },
      hit: { x: x + HIT_DX, y: HIT_Y },
      size: PIECES.keep,
      column: slot.column,
      level: 0,
      badgeAt: { x: 0, y: FLAG_FOOT - FLAG.h - 18 },
      popupAt: { x, y: GROUND_Y - 214 },
    }
    for (const part of [keep, tower, plate]) {
      part.setInteractive({ useHandCursor: true })
      part.on('pointerdown', () => this.submit(castle))
    }
    return castle
  }

  /**
   * One floor of the tower, or one block on the steps (standing on plain sand blocks), with its
   * answer on a sign across its face. The tower's top floor wears battlements and a flag.
   */
  private createFloor(label: string, index: number, slot: Slot): Castle {
    const rim = RIMS[index % RIMS.length]
    const tower = this.layout === 'tower'
    const piece = tower ? PIECES.floor : PIECES.block
    const sign = tower ? FLOOR_SIGN : BLOCK_SIGN
    const texture = tower ? ART.floor : ART.block
    const { x, y } = slot
    const parts: GameObjects.GameObject[] = [this.add.image(0, 0, texture)]
    const top = slot.level === this.slots.length - 1
    if (tower && top) {
      const cubeY = -piece.h / 2 - PIECES.cube.h / 2
      parts.push(...[-36, -12, 12, 36].map((dx) => this.add.image(dx, cubeY, ART.cube)))
      parts.push(
        this.add
          .image(0, cubeY - PIECES.cube.h / 2, flagKey(rim))
          .setOrigin(FLAG.poleX / FLAG.w, 1),
      )
    }
    if (!tower) {
      // The plain blocks this answer stands on.
      for (let level = 0; level < slot.level; level++) {
        const blockY = GROUND_Y - FLOOR_H * (level + 0.5)
        const block = this.add
          .image(x, blockY, ART.block)
          .setDepth(DEPTH.castle)
          .setData('homeY', blockY)
        this.scenery.push(block)
        this.staticBox(x, blockY, piece.w, piece.h)
      }
    }
    const plate = this.add
      .rectangle(0, 0, sign.w, sign.h, 0xfffaf0)
      .setRounded(12)
      .setStrokeStyle(5, rim)
    const text = this.label(label)
    fitLabel(text, { width: sign.w - 12, height: sign.h - 4 })
    parts.push(plate, text, ...this.numberBadge(-sign.w / 2 + 2, -sign.h / 2 + 2, index))
    const container = this.add.container(x, y, parts).setDepth(DEPTH.castle)
    const floor: Castle = {
      index,
      kind: 'floor',
      container,
      plate,
      blocks: [],
      rim,
      bodies: [this.staticBox(x, y, piece.w, piece.h)],
      home: { x, y },
      hit: { x: x - piece.w / 2 - PUFFER_RADIUS * FLIGHT_SCALE, y },
      size: { w: piece.w, h: piece.h },
      column: slot.column,
      level: slot.level,
      // Beside a tower floor (a floor sits on top of it); above a step (nothing does).
      badgeAt: tower ? { x: piece.w / 2 + 24, y: 0 } : { x: 0, y: -piece.h / 2 - 24 },
      popupAt: tower ? { x: x + piece.w / 2 + 30, y: y - 52 } : { x, y: y - piece.h / 2 - 66 },
    }
    container.setSize(piece.w, piece.h).setInteractive({ useHandCursor: true })
    container.on('pointerdown', () => this.submit(floor))
    return floor
  }

  /** A static physics box for this question (cleared with it). */
  private staticBox(x: number, y: number, w: number, h: number): MatterJS.BodyType {
    const body = this.matter.add.rectangle(x, y, w, h, { isStatic: true })
    this.statics.push(body)
    return body
  }

  protected dim(chosen: Castle | null) {
    for (const c of this.choices) {
      // An answer during the entrance finishes it at once.
      this.tweens.killTweensOf(c.container)
      c.container.setPosition(c.home.x, c.home.y).setAlpha(chosen && c !== chosen ? 0.5 : 1)
    }
    for (const block of this.scenery) {
      this.tweens.killTweensOf(block)
      block.setAlpha(1).setY(block.getData('homeY') as number)
    }
  }

  private play(castle: Castle, plan: EffectPlan, popup?: string) {
    const { container } = castle
    container.setAlpha(1)
    this.juice.play(plan, {
      x: castle.hit.x - HIT_DX,
      y: castle.hit.y,
      target: container,
      badgeIn: container,
      badgeAt: castle.badgeAt,
      popup,
      popupAt: popup ? castle.popupAt : undefined,
    })
  }

  protected onCorrect(castle: Castle, result: AnswerResult, plan: EffectPlan) {
    this.onLanding(() => {
      castle.plate.setStrokeStyle(8, 0x2ecc71)
      this.play(castle, plan, this.scoreLabel(result))
      if (this.calm) {
        // Reduced motion: a castle's top is simply gone; a floor stays, marked right.
        for (const block of castle.blocks) block.setVisible(false)
        return
      }
      // Crash: the top breaks off and tumbles; the puffer carries on through it.
      this.knockDown(castle)
      this.releasePuffer()
    })
  }

  protected onWrong(castle: Castle, plan: EffectPlan) {
    this.onLanding(() => {
      castle.plate.setFillStyle(0xffd6d7, 1).setStrokeStyle(5, 0xe5484d)
      this.play(castle, plan)
      // Boing: this castle holds, and the puffer bounces off it onto the sand.
      if (!this.calm) this.releasePuffer()
    })
  }

  protected revealCorrect(castle: Castle, plan: EffectPlan) {
    this.onLanding(() => {
      castle.plate.setStrokeStyle(8, 0x2ecc71)
      this.play(castle, plan)
    })
  }

  protected updateHud() {
    const text = `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}  ·  Score: ${this.score}`
    // The score changes when the puffer lands, not while it's still flying.
    this.onLanding(() => this.hudText.setText(text))
  }

  protected showFinish(total: number) {
    this.promptText.setText(this.score / total >= 0.8 ? 'Great job!' : 'Nice try!')
    this.hudText.setText('All done!')
    // The puffer comes home to the sling for the end of the game.
    this.hint.setVisible(false)
    this.clearFlyer()
    this.restPuffer()
  }
}
