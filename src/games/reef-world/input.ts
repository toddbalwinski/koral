import { Input } from 'phaser'
import type { Scene } from 'phaser'
import { autoSwimTo } from '@/games/reef-world/swim'
import type { Intent } from '@/games/reef-world/swim'

/** Touch drag: a full push is this many screen pixels from where the finger went down. */
const JOYSTICK_RADIUS = 70
const DEAD_ZONE = 12
/** A press shorter than this, that barely moved, is a tap (swim to that spot). */
const TAP_MS = 250
const TAP_MOVE = 12

export type WorldInput = {
  /** What the player wants right now. `from` is the fish's position (for tap-to-swim and mouse-hold). */
  read(from: { x: number; y: number }): Intent
  destroy(): void
}

/**
 * Keyboard (WASD or arrows, Space to dash) only while the canvas has focus (it takes focus when the
 * world opens), so the arrow keys and Space still scroll and press buttons everywhere else on the page. A finger drag is a joystick; a
 * tap or a held mouse button swims toward that spot.
 */
export function createInput(
  scene: Scene,
  /** Called with the world point of a tap; return true to use the tap (the fish won't swim there). */
  onTap: (spot: { x: number; y: number }) => boolean = () => false,
): WorldInput {
  const keyboard = scene.input.keyboard
  const keys = keyboard?.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE') as
    Record<string, Input.Keyboard.Key> | undefined
  const canvas = scene.game.canvas
  canvas.tabIndex = 0
  let focused = false
  const { UP, DOWN, LEFT, RIGHT, SPACE } = Input.Keyboard.KeyCodes
  const capture = [UP, DOWN, LEFT, RIGHT, SPACE]
  const onFocus = () => {
    focused = true
    keyboard?.addCapture(capture)
  }
  const onBlur = () => {
    focused = false
    keyboard?.removeCapture(capture)
  }
  canvas.addEventListener('focus', onFocus)
  canvas.addEventListener('blur', onBlur)
  // The keys steer at once when the world opens, without a click first. Not while a form field
  // has focus: changing a setting there (the water, name tags) restarts the world.
  if (!document.activeElement?.matches('input, select, textarea')) {
    canvas.focus({ preventScroll: true })
  }

  let target: { x: number; y: number } | null = null
  let downAt: { x: number; y: number; t: number } | null = null
  let touchDrag: { dx: number; dy: number } | null = null
  let holdPoint: { x: number; y: number } | null = null

  const down = (p: Input.Pointer) => {
    canvas.focus({ preventScroll: true })
    downAt = { x: p.x, y: p.y, t: scene.time.now }
    target = null
    if (!p.wasTouch) holdPoint = { x: p.worldX, y: p.worldY }
  }
  const move = (p: Input.Pointer) => {
    if (!p.isDown || !downAt) return
    if (p.wasTouch) {
      const dx = p.x - downAt.x
      const dy = p.y - downAt.y
      const len = Math.hypot(dx, dy)
      touchDrag =
        len < DEAD_ZONE
          ? null
          : {
              dx: (dx / len) * Math.min(1, len / JOYSTICK_RADIUS),
              dy: (dy / len) * Math.min(1, len / JOYSTICK_RADIUS),
            }
    } else {
      holdPoint = { x: p.worldX, y: p.worldY }
    }
  }
  const up = (p: Input.Pointer) => {
    const start = downAt
    downAt = null
    touchDrag = null
    holdPoint = null
    if (!start) return
    const quick = scene.time.now - start.t < TAP_MS
    const still = Math.hypot(p.x - start.x, p.y - start.y) < TAP_MOVE
    // A tap on something clickable (a building, a plot) belongs to that thing, not to the fish.
    if (!quick || !still || scene.input.hitTestPointer(p).length > 0) return
    const spot = { x: p.worldX, y: p.worldY }
    if (!onTap(spot)) target = spot
  }
  scene.input.on('pointerdown', down)
  scene.input.on('pointermove', move)
  scene.input.on('pointerup', up)
  scene.input.on('pointerupoutside', up)

  return {
    read(from) {
      let dx = 0
      let dy = 0
      let dash = false
      if (focused && keys) {
        dx =
          (keys.D.isDown || keys.RIGHT.isDown ? 1 : 0) - (keys.A.isDown || keys.LEFT.isDown ? 1 : 0)
        dy = (keys.S.isDown || keys.DOWN.isDown ? 1 : 0) - (keys.W.isDown || keys.UP.isDown ? 1 : 0)
        dash = Input.Keyboard.JustDown(keys.SPACE)
      }
      if (dx === 0 && dy === 0) {
        if (touchDrag) ({ dx, dy } = touchDrag)
        else if (holdPoint) {
          // Slows down as it arrives, so the fish doesn't swim past the spot and turn back.
          ;({ dx, dy } = autoSwimTo(from, holdPoint))
        } else if (target) {
          ;({ dx, dy } = autoSwimTo(from, target))
          if (dx === 0 && dy === 0) target = null
        }
      } else {
        target = null // a key press cancels a tapped destination
      }
      return { dx, dy, dash }
    },
    destroy() {
      canvas.removeEventListener('focus', onFocus)
      canvas.removeEventListener('blur', onBlur)
      try {
        onBlur()
        scene.input.off('pointerdown', down)
        scene.input.off('pointermove', move)
        scene.input.off('pointerup', up)
        scene.input.off('pointerupoutside', up)
        if (keyboard) for (const k of Object.values(keys ?? {})) keyboard.removeKey(k)
      } catch {
        // game.destroy() has already torn the input plugins down; nothing left to detach.
      }
    },
  }
}
