import type { GameObjects, Scene } from 'phaser'
import { DEFAULT_AVATAR, avatarKey } from '@/lib/avatars'
import { GAME_FONT } from '@/games/shared/constants'

// Life in the water that nobody bought: bubbles, plankton and small fish. All of it is a fixed pool
// of sprites kept inside the camera's view (plus a margin), so a huge world costs the same as a small one.

export type Budget = { fish: number; bubbles: number; plankton: number }
export type Rect = { x: number; y: number; w: number; h: number }

/** How much ambient life to show. Low detail is about a third; reduced motion is nearly still. */
export function ambientBudget(lowDetail: boolean, reduced: boolean): Budget {
  if (reduced) return { fish: 2, bubbles: 0, plankton: 2 }
  return lowDetail
    ? { fish: 6, bubbles: 12, plankton: 16 }
    : { fish: 18, bubbles: 40, plankton: 60 }
}

/** The rectangle grown by `fraction` of its size on every side. */
export const growRect = (r: Rect, fraction: number): Rect => ({
  x: r.x - r.w * fraction,
  y: r.y - r.h * fraction,
  w: r.w * (1 + 2 * fraction),
  h: r.h * (1 + 2 * fraction),
})

export const insideRect = (r: Rect, x: number, y: number) =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h

/** Only things within the view plus this much animate. */
const MARGIN = 0.2
const FISH_TINTS = [0xffd166, 0x4cc9f0, 0xf72585, 0x80ed99, 0xb5179e, 0xffffff]

type Mote = {
  sprite: GameObjects.Image
  kind: keyof Budget
  vx: number
  vy: number
  phase: number
  /** A classmate's first name, floating over their fish. */
  label?: GameObjects.Text
}

export type AmbientField = {
  /** Call every frame with what the camera shows (in world units), the time and the frame step in ms. */
  update(view: Rect, t: number, dtMs: number): void
  setBudget(b: Budget): void
}

/** Pools sprites for the largest budget and shows only as many as the current one allows. */
export function createAmbient(
  scene: Scene,
  start: Budget,
  max: Budget,
  /** Classmates' fish (texture key and first name) take the first fish slots. */
  classmates: { key: string; name: string }[] = [],
): AmbientField {
  const groups: Record<keyof Budget, Mote[]> = { fish: [], bubbles: [], plankton: [] }
  const KINDS = ['fish', 'bubbles', 'plankton'] as const
  const make = (kind: keyof Budget, count: number) => {
    for (let i = 0; i < count; i++) {
      const sprite = scene.add
        .image(
          0,
          0,
          kind === 'fish'
            ? `fish-${avatarKey(DEFAULT_AVATAR)}`
            : kind === 'bubbles'
              ? 'bubble'
              : 'plankton',
        )
        .setVisible(false)
      const fish = kind === 'fish'
      sprite.setDepth(fish ? -20 : kind === 'bubbles' ? 5 : -30)
      if (fish)
        sprite.setScale(0.25 + Math.random() * 0.2).setTint(FISH_TINTS[i % FISH_TINTS.length])
      else sprite.setAlpha(kind === 'bubbles' ? 0.55 : 0.35).setScale(0.4 + Math.random() * 0.6)
      const dir = i % 2 ? 1 : -1
      const mate = fish ? classmates[i] : undefined
      if (mate) sprite.setTexture(mate.key).clearTint().setScale(0.5)
      groups[kind].push({
        label: mate?.name
          ? scene.add
              .text(0, 0, mate.name, {
                fontFamily: GAME_FONT,
                fontSize: '20px',
                color: '#ffffff',
                stroke: '#0b2a4a',
                strokeThickness: 4,
              })
              .setOrigin(0.5, 1)
              .setDepth(-19)
              .setVisible(false)
          : undefined,
        sprite,
        kind,
        // Fish go sideways at their own pace; bubbles rise; plankton barely drifts.
        vx: fish ? dir * (50 + Math.random() * 70) : (Math.random() - 0.5) * 10,
        vy: kind === 'bubbles' ? -(30 + Math.random() * 40) : (Math.random() - 0.5) * 6,
        phase: Math.random() * 6.28,
      })
    }
  }
  make('fish', max.fish)
  make('bubbles', max.bubbles)
  make('plankton', max.plankton)

  let budget = start
  let placed = false
  const place = (m: Mote, area: Rect, anywhere: boolean) => {
    const x = area.x + Math.random() * area.w
    let y = area.y + Math.random() * area.h
    let px = x
    if (!anywhere) {
      // Re-enter from the side or the bottom the thing is heading away from.
      if (m.kind === 'bubbles') y = area.y + area.h
      else if (m.kind === 'fish') px = m.vx > 0 ? area.x : area.x + area.w
    }
    m.sprite.setPosition(px, y)
  }

  return {
    setBudget(b) {
      budget = b
      for (const kind of KINDS)
        groups[kind].forEach((m, i) => {
          m.sprite.setVisible(i < b[kind] && placed)
          m.label?.setVisible(i < b[kind] && placed)
        })
    },
    update(view, t, dtMs) {
      const area = growRect(view, MARGIN)
      const dt = dtMs / 1000
      for (const kind of KINDS) {
        groups[kind].forEach((m, i) => {
          if (i >= budget[kind]) {
            if (m.sprite.visible) m.sprite.setVisible(false)
            m.label?.setVisible(false)
            return
          }
          if (!placed || !insideRect(area, m.sprite.x, m.sprite.y)) {
            place(m, area, !placed)
            m.sprite.setVisible(true)
          }
          const bob = Math.sin(t * 0.002 + m.phase)
          m.sprite.x += (m.vx + (m.kind === 'bubbles' ? bob * 12 : 0)) * dt
          m.sprite.y += (m.vy + (m.kind === 'fish' ? bob * 10 : 0)) * dt
          if (m.kind === 'fish') m.sprite.setFlipX(m.vx < 0)
          m.label?.setPosition(m.sprite.x, m.sprite.y - m.sprite.displayHeight / 2).setVisible(true)
        })
      }
      placed = true
    },
  }
}
