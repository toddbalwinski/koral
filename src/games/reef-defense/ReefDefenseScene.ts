import type { GameObjects } from 'phaser'
import { addHud, addPromptPanel, HUD_COMBO_AT, paintSea } from '@/games/shared/art'
import type { Hud } from '@/games/shared/art'
import { gameFont, GAME_HEIGHT as HEIGHT, GAME_WIDTH as WIDTH } from '@/games/shared/constants'
import type { EffectPlan } from '@/games/shared/juice'
import { QuestionScene } from '@/games/shared/QuestionScene'
import type { Choice } from '@/games/shared/QuestionScene'
import type { AnswerResult, PlayableQuestion } from '@/lib/types'
import {
  answerPearls,
  autoSpend,
  CELL,
  cellCenter,
  FISH,
  GRID,
  hitDamage,
  hurtReef,
  PADS,
  PATH_LENGTH,
  pickTarget,
  pointAt,
  REEF_HEALTH,
  reefOutcome,
  sellValue,
  START_PEARLS,
  TOWER_KINDS,
  towerStats,
  trailCells,
  upgradeCost,
  WAVE_GAP_S,
  waveFor,
  within,
} from '@/games/reef-defense/defense'
import type { FishKind, PadState, TowerKind } from '@/games/reef-defense/defense'
import type { ArtName } from '@/games/shared/kenney'
import { artKey, loadArt } from '@/games/shared/kenney'
import { fitLabel } from '@/games/shared/fitLabel'

/** The prompt panel (its shadow is painted into the background). */
const PROMPT = { x: WIDTH / 2, y: 66, width: 760, height: 92, depth: 6 }
/** The answer shells along the bottom, above the HUD bar. */
const SHELL_Y = 512
const COLOR = { right: 0x2ecc71, wrong: 0xe5484d, plaque: 0xffffff, ink: '#062c55' }
const MENU_DEPTH = 9
const BASE_ART: Record<TowerKind, ArtName> = {
  dart: 'baseA',
  cannon: 'baseB',
  net: 'baseC',
  rocket: 'baseD',
}
const HEAD_ART: Record<TowerKind, ArtName> = {
  dart: 'headDart',
  cannon: 'headCannon',
  net: 'headNet',
  rocket: 'headRocket',
}
const SHOT_ART: Record<TowerKind, ArtName> = {
  dart: 'shotDart',
  cannon: 'shotCannon',
  net: 'bubble',
  rocket: 'shotRocket',
}
const FISH_ART: Record<FishKind, ArtName> = {
  green: 'fishGreen',
  pink: 'fishPink',
  eel: 'fishEel',
  red: 'fishRed',
  orange: 'fishOrange',
  puffer: 'fishPuffer',
}

type Shell = Choice & { plaque: GameObjects.Rectangle; text: GameObjects.Text }

type Fish = {
  id: number
  kind: FishKind
  hp: number
  distance: number
  x: number
  y: number
  slowUntil: number
  slow: number
  art: GameObjects.Image
  bar: GameObjects.Rectangle | null
}

type Pad = PadState & {
  marker: GameObjects.Container
  base: GameObjects.Image | null
  head: GameObjects.Image | null
  pips: GameObjects.Arc[]
  cooldown: number
}

/**
 * Reef Defense: a tower defense in the style kids know. Fish swim a sandy trail to the reef in
 * waves that start on a countdown (or early with "Send now"). Right answers pay pearls; tap a pad to
 * build one of four towers (dart, cannon, bubble net, rocket), tap a tower to upgrade or sell it.
 * Towers aim and fire on their own. Keyboard players' pearls build and upgrade by themselves. The
 * reef's health is the game's own ending; points come from answers alone.
 */
export class ReefDefenseScene extends QuestionScene<Shell> {
  static readonly KEY = 'ReefDefenseScene'

  protected readonly retryMessage = 'Tap your shell again.'
  private promptText!: GameObjects.Text
  private pearlText!: GameObjects.Text
  private waveButton!: GameObjects.Container
  private waveLabel!: GameObjects.Text
  private hud!: Hud
  private fish: Fish[] = []
  private pads: Pad[] = []
  private shots: GameObjects.Image[] = []
  private rings: GameObjects.Arc[] = []
  private menu: GameObjects.Container | null = null
  private pearls = START_PEARLS
  private health = REEF_HEALTH
  private wave = 0
  /** Seconds until the next wave sets off; null while a wave is still coming in or before play. */
  private countdown: number | null = null
  private spawning = 0
  private nextId = 0
  private over = false
  /** Until the player taps a pad, pearls spend themselves (keyboard players). */
  private autoBuild = true

  constructor() {
    super(ReefDefenseScene.KEY)
  }

  preload() {
    loadArt(this, [
      ...new Set([
        'pathSand',
        'weedGreen',
        'weedPink',
        'weedOrange',
        'rockA',
        'bubble',
        ...Object.values(BASE_ART),
        ...Object.values(HEAD_ART),
        ...Object.values(SHOT_ART),
        ...Object.values(FISH_ART),
      ] as const),
    ])
  }

  create() {
    this.fish = []
    this.pads = []
    this.shots = []
    this.rings = []
    this.menu = null
    this.pearls = START_PEARLS
    this.health = REEF_HEALTH
    this.wave = 0
    this.countdown = null
    this.spawning = 0
    this.over = false
    this.autoBuild = true

    paintSea(this, 'rd3-sea', {
      chrome: { prompt: PROMPT },
      top: 0x5cc4dc,
      bottom: 0x0b5a8c,
      rays: 0.8,
      floor: null,
      scenery: false,
      seed: 7,
    })
    this.add.image(0, 0, 'rd3-sea').setOrigin(0)
    this.layMap()

    addPromptPanel(this, PROMPT)
    this.promptText = this.add
      .text(WIDTH / 2, PROMPT.y, '', {
        fontFamily: gameFont(),
        fontSize: '34px',
        fontStyle: 'bold',
        color: COLOR.ink,
        align: 'center',
        wordWrap: { width: 720 },
      })
      .setOrigin(0.5)
      .setDepth(6)
    this.pearlText = this.add
      .text(GRID.x + 4, GRID.y + 4, '', {
        fontFamily: gameFont(),
        fontSize: '22px',
        fontStyle: 'bold',
        color: COLOR.ink,
        backgroundColor: '#fff3d6',
        padding: { x: 10, y: 5 },
      })
      .setDepth(7)
    this.createWaveButton()
    this.hud = addHud(this, this.juiceLayout().depth)
    this.createNotice(GRID.y + 60)
    this.showPearls()

    this.start()
  }

  // The combo badge sits on the HUD bar, drawn at the effects' depth.
  protected juiceLayout() {
    return { depth: 4, comboAt: HUD_COMBO_AT }
  }

  // Map -----------------------------------------------------------------------------------

  private layMap() {
    const tile = (CELL / 64) * 1.02
    const onTrail = new Set<string>()
    // A darker rim and a sandbar side under the sand, so the trail reads as a raised sandbar
    // rather than flat tiles (one Graphics object for the whole trail).
    const rim = this.add.graphics().setDepth(0.4)
    const shown = trailCells().filter(([c]) => c >= 0 && c < GRID.cols)
    for (const [c, r] of trailCells()) onTrail.add(`${c},${r}`)
    for (const [color, alpha, dy] of [
      [0x9c7b48, 1, 5],
      [0xc9a56a, 1, 0],
    ] as const) {
      rim.fillStyle(color, alpha)
      for (const [c, r] of shown) {
        const at = cellCenter(c, r)
        rim.fillRect(at.x - CELL / 2 - 4, at.y - CELL / 2 - 4 + dy, CELL + 8, CELL + 8)
      }
    }
    for (const [c, r] of shown) {
      const at = cellCenter(c, r)
      this.add.image(at.x, at.y, artKey('pathSand')).setScale(tile).setDepth(0.5)
    }
    // Seaweed and rocks on a few open cells (fixed, so every game looks the same).
    const decor: [number, number, ArtName, number][] = [
      [2, 3, 'rockA', 0.6],
      [6, 6, 'weedPink', 0.7],
      [10, 6, 'rockA', 0.55],
      [12, 5, 'weedOrange', 0.7],
      [8, 0, 'weedPink', 0.55],
      [13, 0, 'rockA', 0.5],
    ]
    for (const [c, r, key, s] of decor) {
      if (onTrail.has(`${c},${r}`)) continue
      const at = cellCenter(c, r)
      this.add
        .image(at.x, at.y + 8, artKey(key))
        .setScale(s)
        .setDepth(1)
    }
    // The reef the trail leads to: a coral bed at the left edge.
    const reefAt = cellCenter(0, 5)
    for (const [dx, dy, key, s] of [
      [-30, 10, 'weedPink', 1.1],
      [-6, 22, 'weedOrange', 1],
      [-34, 40, 'weedGreen', 1.1],
      [-14, 46, 'rockA', 0.9],
    ] as const) {
      this.add
        .image(reefAt.x + dx, reefAt.y + dy, artKey(key))
        .setScale(s)
        .setDepth(3)
    }

    PADS.forEach((at, i) => {
      const ring = this.add
        .circle(0, 0, 19, 0xffffff, 0.22)
        .setStrokeStyle(3, 0xffffff, 0.75)
        .setInteractive({ useHandCursor: true })
      const plus = this.add
        .text(0, -1, '+', { fontFamily: gameFont(), fontSize: '26px', fontStyle: 'bold' })
        .setOrigin(0.5)
      const marker = this.add.container(at.x, at.y, [ring, plus]).setDepth(1.2)
      const pad: Pad = {
        kind: null,
        level: 0,
        marker,
        base: null,
        head: null,
        pips: [],
        cooldown: 0,
      }
      ring.on('pointerdown', () => this.openMenu(i))
      this.pads.push(pad)
    })
  }

  // Waves ---------------------------------------------------------------------------------

  private createWaveButton() {
    const at = cellCenter(14, 6)
    const plate = this.add
      .rectangle(0, 0, 150, 40, 0x062c55, 0.9)
      .setRounded(20)
      .setStrokeStyle(3, 0xfff3a0)
      .setInteractive({ useHandCursor: true })
    this.waveLabel = this.add
      .text(0, 0, '', { fontFamily: gameFont(), fontSize: '19px', fontStyle: 'bold' })
      .setOrigin(0.5)
    plate.on('pointerdown', () => this.sendWave())
    this.waveButton = this.add.container(at.x - 20, at.y, [plate, this.waveLabel]).setDepth(7)
    this.showWaveButton()
  }

  private showWaveButton() {
    const ready = this.countdown !== null && !this.over
    this.waveButton.setVisible(ready)
    if (ready) this.waveLabel.setText(`Wave ${this.wave + 1} in ${Math.ceil(this.countdown!)}  ▶`)
  }

  // The first wave's countdown starts once the first question is open to answer.
  protected startClock() {
    super.startClock()
    if (this.wave === 0 && this.countdown === null && this.spawning === 0) {
      this.countdown = WAVE_GAP_S
    }
  }

  private sendWave() {
    if (this.over || this.countdown === null) return
    this.countdown = null
    this.wave++
    const wave = waveFor(this.wave)
    this.spawning = wave.fish.length
    wave.fish.forEach((kind, i) =>
      this.time.delayedCall(i * wave.spacingMs, () => {
        if (this.over) return
        this.spawn(kind, 0)
        this.spawning--
      }),
    )
    this.showWaveButton()
    this.updateHud()
  }

  private spawn(kind: FishKind, distance: number) {
    const stats = FISH[kind]
    const p = pointAt(distance)
    const art = this.add
      .image(p.x, p.y, artKey(FISH_ART[kind]))
      .setScale(stats.scale)
      .setDepth(kind === 'puffer' ? 2.2 : 2)
    const bar =
      stats.hp >= 8
        ? this.add
            .rectangle(p.x - 20, p.y - 30 * stats.scale, 40, 5, COLOR.right)
            .setOrigin(0, 0.5)
            .setDepth(2.3)
        : null
    this.fish.push({
      id: this.nextId++,
      kind,
      hp: stats.hp,
      distance,
      x: p.x,
      y: p.y,
      slowUntil: 0,
      slow: 1,
      art,
      bar,
    })
  }

  update(time: number, delta: number) {
    if (this.over) return
    const dt = Math.min(delta, 50) / 1000
    if (this.countdown !== null) {
      this.countdown -= dt
      if (this.countdown <= 0) this.sendWave()
      else this.showWaveButton()
    } else if (this.wave > 0 && this.spawning === 0 && this.fish.length === 0) {
      this.countdown = WAVE_GAP_S
      this.showWaveButton()
    }

    for (const f of [...this.fish]) {
      const stats = FISH[f.kind]
      const slow = time < f.slowUntil ? f.slow : 1
      f.distance += stats.speed * slow * dt
      const p = pointAt(f.distance)
      f.x = p.x
      f.y = p.y
      // The art faces right: flip it to swim left, otherwise turn it to face the way it swims.
      const left = Math.cos(p.angle) < -0.1
      f.art
        .setPosition(p.x, p.y)
        .setFlipX(left)
        .setRotation(left ? p.angle - Math.PI : p.angle)
        .setTint(slow < 1 ? 0xb8e8ff : 0xffffff)
      f.bar?.setPosition(p.x - 20, p.y - 30 * stats.scale)
      if (f.distance >= PATH_LENGTH) {
        this.health = hurtReef(this.health, stats.damage)
        this.removeFish(f)
        this.updateHud()
      }
    }

    for (const pad of this.pads) {
      if (!pad.kind) continue
      pad.cooldown -= delta
      if (pad.cooldown > 0) continue
      const stats = towerStats(pad.kind, pad.level)
      const from = pad.marker
      const target = pickTarget(from, stats.range, this.fish)
      if (!target) continue
      pad.cooldown = stats.cooldownMs
      pad.head?.setRotation(Math.atan2(target.y - from.y, target.x - from.x) + Math.PI / 2)
      this.fire(pad.kind, stats, { x: from.x, y: from.y }, target, time)
    }
  }

  private fire(
    kind: TowerKind,
    stats: ReturnType<typeof towerStats>,
    from: { x: number; y: number },
    target: Fish,
    time: number,
  ) {
    const hit = stats.splash > 0 ? within(target, stats.splash, this.fish) : [target]
    for (const f of hit) {
      if (stats.slowMs > 0) {
        f.slowUntil = time + stats.slowMs
        f.slow = stats.slow
      }
      const damage = hitDamage(stats.damage, FISH[f.kind].armour, stats.pierce)
      if (damage === 0) continue
      f.hp -= damage
      if (f.bar) f.bar.setScale(Math.max(0, f.hp / FISH[f.kind].hp), 1)
      if (f.hp <= 0) this.pop(f)
    }
    if (this.calm) return
    const shot =
      this.shots.find((s) => !s.visible) ??
      this.shots[this.shots.push(this.add.image(0, 0, artKey('shotDart')).setDepth(2.5)) - 1]
    shot
      .setTexture(artKey(SHOT_ART[kind]))
      .setPosition(from.x, from.y)
      .setScale(kind === 'net' ? 0.45 : 0.8)
      .setRotation(Math.atan2(target.y - from.y, target.x - from.x) + Math.PI / 2)
      .setVisible(true)
    this.tweens.add({
      targets: shot,
      x: target.x,
      y: target.y,
      duration: kind === 'rocket' ? 240 : 150,
      onComplete: () => {
        shot.setVisible(false)
        if (stats.splash > 0) this.ring(target.x, target.y, stats.splash, kind === 'net')
      },
    })
  }

  /** A quick ring where a cannonball or bubble net lands. */
  private ring(x: number, y: number, radius: number, net: boolean) {
    const ring =
      this.rings.find((r) => !r.visible) ??
      this.rings[this.rings.push(this.add.circle(0, 0, 10).setDepth(2.4)) - 1]
    ring
      .setPosition(x, y)
      .setRadius(radius)
      .setFillStyle(net ? 0xb8e8ff : 0xffd37a, 0.35)
      .setScale(0.3)
      .setAlpha(1)
      .setVisible(true)
    this.tweens.add({
      targets: ring,
      scale: 1,
      alpha: 0,
      duration: 260,
      onComplete: () => ring.setVisible(false),
    })
  }

  /** A fish is popped: it may split, then fades. */
  private pop(f: Fish) {
    if (!this.fish.includes(f)) return
    this.removeFish(f, true)
    FISH[f.kind].splitsInto.forEach((kind, i) => this.spawn(kind, Math.max(0, f.distance - i * 14)))
  }

  private removeFish(f: Fish, popped = false) {
    this.fish = this.fish.filter((o) => o !== f)
    f.bar?.destroy()
    if (!popped || this.calm) {
      f.art.destroy()
      return
    }
    this.tweens.add({
      targets: f.art,
      scale: f.art.scale * 1.4,
      alpha: 0,
      duration: 200,
      onComplete: () => f.art.destroy(),
    })
  }

  // Building ------------------------------------------------------------------------------

  private build(i: number, kind: TowerKind) {
    const pad = this.pads[i]
    const cost = towerStats(kind, 1).cost
    if (pad.kind || this.pearls < cost || this.over) return
    this.pearls -= cost
    pad.kind = kind
    pad.level = 1
    pad.marker.setVisible(false)
    pad.base = this.add
      .image(pad.marker.x, pad.marker.y, artKey(BASE_ART[kind]))
      .setScale(0.72)
      .setDepth(1.5)
      .setInteractive({ useHandCursor: true })
    pad.base.on('pointerdown', () => this.openMenu(i))
    pad.head = this.add
      .image(pad.marker.x, pad.marker.y, artKey(HEAD_ART[kind]))
      .setScale(0.72)
      .setDepth(1.6)
    this.drawPips(pad)
    if (!this.calm) {
      this.tweens.add({
        targets: [pad.base, pad.head],
        scale: { from: 0.3, to: 0.72 },
        duration: 220,
      })
    }
    this.showPearls()
  }

  private upgrade(i: number) {
    const pad = this.pads[i]
    const cost = pad.kind && upgradeCost(pad.kind, pad.level)
    if (!pad.kind || cost === null || cost === undefined || this.pearls < cost) return
    this.pearls -= cost
    pad.level++
    this.drawPips(pad)
    this.showPearls()
  }

  private sell(i: number) {
    const pad = this.pads[i]
    if (!pad.kind) return
    this.pearls += sellValue(pad.kind, pad.level)
    pad.base?.destroy()
    pad.head?.destroy()
    pad.pips.forEach((p) => p.destroy())
    Object.assign(pad, { kind: null, level: 0, base: null, head: null, pips: [], cooldown: 0 })
    pad.marker.setVisible(true)
    this.showPearls()
  }

  /** Level pips under a tower: one gold dot per level. */
  private drawPips(pad: Pad) {
    pad.pips.forEach((p) => p.destroy())
    pad.pips = Array.from({ length: pad.level }, (_, k) =>
      this.add
        .circle(pad.marker.x + (k - (pad.level - 1) / 2) * 11, pad.marker.y + 25, 4, 0xffd447)
        .setStrokeStyle(1.5, 0x062c55)
        .setDepth(1.7),
    )
  }

  /** Keyboard players' pearls build and upgrade by themselves until they tap a pad. */
  private autoSpendPearls() {
    if (!this.autoBuild) return
    for (
      let step = autoSpend(this.pads, this.pearls);
      step;
      step = autoSpend(this.pads, this.pearls)
    ) {
      if (step.build) this.build(step.pad, step.build)
      else this.upgrade(step.pad)
    }
  }

  private showPearls() {
    this.pearlText.setText(`Pearls: ${this.pearls}`)
  }

  // Build menu: a small card over the pad, with a range ring. Tapping outside closes it.
  private openMenu(i: number) {
    if (this.over) return
    this.autoBuild = false
    this.closeMenu()
    const pad = this.pads[i]
    const items: { label: string; cost: number | null; act: () => void; icon?: TowerKind }[] =
      pad.kind === null
        ? TOWER_KINDS.map((kind) => ({
            label: towerStats(kind, 1).name,
            cost: towerStats(kind, 1).cost,
            icon: kind,
            act: () => this.build(i, kind),
          }))
        : [
            {
              label:
                upgradeCost(pad.kind, pad.level) === null
                  ? 'Top level'
                  : `Upgrade to ${pad.level + 1}`,
              cost: upgradeCost(pad.kind, pad.level),
              act: () => this.upgrade(i),
            },
            {
              label: `Sell (+${sellValue(pad.kind, pad.level)})`,
              cost: 0,
              act: () => this.sell(i),
            },
          ]
    const rowH = 44
    const w = 196
    const h = items.length * rowH + 16
    const x = Math.min(Math.max(pad.marker.x, w / 2 + 8), WIDTH - w / 2 - 8)
    const above = pad.marker.y - 34 - h / 2
    const y = above - h / 2 < GRID.y ? pad.marker.y + 34 + h / 2 : above
    const parts: GameObjects.GameObject[] = []
    // Taps anywhere else close the menu.
    const shade = this.add
      .rectangle(WIDTH / 2 - x, HEIGHT / 2 - y, WIDTH, HEIGHT, 0x000000, 0.001)
      .setInteractive()
    shade.on('pointerdown', () => this.closeMenu())
    parts.push(shade)
    if (pad.kind) {
      const range = towerStats(pad.kind, pad.level).range
      parts.push(
        this.add
          .circle(pad.marker.x - x, pad.marker.y - y, range, 0xffffff, 0.12)
          .setStrokeStyle(2, 0xffffff, 0.6),
      )
    }
    parts.push(this.add.rectangle(0, 0, w, h, 0xffffff).setRounded(16).setStrokeStyle(3, 0x1fb5c9))
    items.forEach((item, k) => {
      const ry = -h / 2 + 8 + rowH * k + rowH / 2
      const affordable = item.cost === null ? false : this.pearls >= item.cost
      const row = this.add
        .rectangle(0, ry, w - 12, rowH - 6, affordable ? 0xe6f7fb : 0xf0f0f0)
        .setRounded(10)
      const label = this.add
        .text(item.icon ? -w / 2 + 46 : -w / 2 + 16, ry, item.label, {
          fontFamily: gameFont(),
          fontSize: '18px',
          fontStyle: 'bold',
          color: COLOR.ink,
        })
        .setOrigin(0, 0.5)
      const price = this.add
        .text(w / 2 - 14, ry, item.cost ? `${item.cost} ●` : '', {
          fontFamily: gameFont(),
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#b05a8a',
        })
        .setOrigin(1, 0.5)
      parts.push(row, label, price)
      if (item.icon) {
        parts.push(
          this.add.image(-w / 2 + 26, ry, artKey(BASE_ART[item.icon])).setScale(0.42),
          this.add.image(-w / 2 + 26, ry, artKey(HEAD_ART[item.icon])).setScale(0.42),
        )
      }
      if (affordable) {
        row.setInteractive({ useHandCursor: true })
        row.on('pointerdown', () => {
          item.act()
          this.closeMenu()
        })
      } else {
        row.setAlpha(0.6)
        label.setAlpha(0.5)
        price.setAlpha(0.5)
      }
    })
    this.menu = this.add.container(x, y, parts).setDepth(MENU_DEPTH)
  }

  private closeMenu() {
    this.menu?.destroy()
    this.menu = null
  }

  // Questions -----------------------------------------------------------------------------

  protected renderQuestion(question: PlayableQuestion): Shell[] {
    for (const c of this.choices) c.container.destroy()
    this.promptText.setText(question.prompt)
    this.updateHud()
    const count = question.choices.length
    const width = Math.min(170, (WIDTH - 60) / count - 14)
    return question.choices.map((label, index) => {
      const x = WIDTH / 2 + (index - (count - 1) / 2) * (width + 14)
      return this.createShell(label, index, x, width)
    })
  }

  private createShell(label: string, index: number, x: number, width: number): Shell {
    const plaque = this.add
      .rectangle(0, 0, width, 60, COLOR.plaque)
      .setRounded(20)
      .setStrokeStyle(4, 0x1fb5c9)
    const text = this.add
      .text(8, 1, label, {
        fontFamily: gameFont(),
        fontSize: '26px',
        fontStyle: 'bold',
        color: COLOR.ink,
      })
      .setOrigin(0.5)
    fitLabel(text, { width: width - 44, height: 46 })
    const container = this.add
      .container(x, SHELL_Y, [plaque, text, ...this.numberBadge(-width / 2 + 4, -24, index)])
      .setDepth(5)
    const choice: Shell = { index, container, plaque, text }
    plaque.setInteractive({ useHandCursor: true })
    plaque.on('pointerdown', () => this.submit(choice))
    return choice
  }

  protected dim(chosen: Shell | null) {
    for (const s of this.choices) s.container.setAlpha(chosen && s !== chosen ? 0.5 : 1)
  }

  protected onCorrect(shell: Shell, result: AnswerResult, plan: EffectPlan) {
    shell.plaque.setStrokeStyle(8, COLOR.right)
    this.juice.play(plan, {
      x: shell.container.x,
      y: shell.container.y,
      target: shell.container,
      badgeIn: shell.container,
      popup: this.scoreLabel(result),
      popupAt: { x: shell.container.x, y: shell.container.y - 60 },
    })
    this.earnPearls(shell, answerPearls(result.big === true))
  }

  /** The pearls fly from the shell to the counter. */
  private earnPearls(shell: Shell, amount: number) {
    const add = () => {
      this.pearls += amount
      this.showPearls()
      this.autoSpendPearls()
    }
    if (this.calm) return add()
    const pearl = this.add
      .image(shell.container.x, shell.container.y, artKey('bubble'))
      .setScale(0.6)
      .setTint(0xffe4f2)
      .setDepth(8)
    this.tweens.add({
      targets: pearl,
      x: this.pearlText.x + 40,
      y: this.pearlText.y + 14,
      duration: 450,
      ease: 'Quad.easeIn',
      onComplete: () => {
        pearl.destroy()
        add()
      },
    })
  }

  protected onWrong(shell: Shell, plan: EffectPlan) {
    shell.plaque.setFillStyle(COLOR.wrong)
    shell.text.setColor('#ffffff')
    this.juice.play(plan, {
      x: shell.container.x,
      y: shell.container.y,
      target: shell.container,
      badgeIn: shell.container,
    })
  }

  protected revealCorrect(shell: Shell, plan: EffectPlan) {
    shell.plaque.setStrokeStyle(8, COLOR.right)
    this.juice.play(plan, {
      x: shell.container.x,
      y: shell.container.y,
      target: shell.container,
      badgeIn: shell.container,
    })
  }

  protected updateHud() {
    this.hud.setProgress(
      `Question ${Math.min(this.current + 1, this.questions.length)} of ${this.questions.length}`,
    )
    this.hud.setScore(`Reef ${this.health}%`)
  }

  protected showFinish() {
    this.over = true
    this.closeMenu()
    this.countdown = null
    this.showWaveButton()
    // A current sweeps the last fish away.
    for (const f of this.fish) {
      f.bar?.destroy()
      if (this.calm) f.art.destroy()
      else
        this.tweens.add({
          targets: f.art,
          x: WIDTH + 80,
          alpha: 0,
          duration: 900,
          ease: 'Quad.easeIn',
          onComplete: () => f.art.destroy(),
        })
    }
    this.fish = []
    for (const c of this.choices) c.container.setVisible(false)
    this.promptText.setText(reefOutcome(this.health, this.wave))
    this.hud.setProgress('Game over')
  }
}
