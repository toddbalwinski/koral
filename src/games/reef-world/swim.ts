import { WORLD_HEIGHT, WORLD_WIDTH } from '@/lib/reefWorld'

// How the student's fish moves: smooth acceleration, drift when you let go, a short dash.
// Pure numbers (no Phaser), so the rules are tested.

export type FishState = {
  x: number
  y: number
  vx: number
  vy: number
  facing: 1 | -1
  /** Milliseconds of dash left. */
  dashMs: number
  /** Milliseconds until the next dash is allowed. */
  cooldownMs: number
}

/** What the player is asking for: a direction (length up to 1) and whether they tapped dash. */
export type Intent = { dx: number; dy: number; dash: boolean }

/** World units per second. */
export const MAX_SPEED = 420
export const DASH_MS = 400
export const DASH_COOLDOWN_MS = 1200
const DASH_BOOST = 2
/** How quickly velocity follows the wanted velocity (per second); lower = more drift. */
const STEER = 6
const DRIFT = 3.5
const MARGIN = 40

export const startFish = (x: number, y: number): FishState => ({
  x,
  y,
  vx: 0,
  vy: 0,
  facing: 1,
  dashMs: 0,
  cooldownMs: 0,
})

export function stepFish(s: FishState, intent: Intent, dtMs: number): FishState {
  const dt = dtMs / 1000
  let { dashMs, cooldownMs } = s
  dashMs = Math.max(0, dashMs - dtMs)
  cooldownMs = Math.max(0, cooldownMs - dtMs)
  if (intent.dash && dashMs === 0 && cooldownMs === 0) {
    dashMs = DASH_MS
    // The cooldown counts from the end of the dash.
    cooldownMs = DASH_MS + DASH_COOLDOWN_MS
  }

  // A diagonal is no faster than a straight line.
  const len = Math.hypot(intent.dx, intent.dy)
  const scale = len > 1 ? 1 / len : 1
  let dx = intent.dx * scale
  let dy = intent.dy * scale
  const steering = len > 0.01
  // Dashing with no direction held goes the way the fish faces.
  if (dashMs > 0 && !steering) {
    dx = s.facing
    dy = 0
  }
  const boost = dashMs > 0 ? DASH_BOOST : 1
  const wantX = steering || dashMs > 0 ? dx * MAX_SPEED * boost : 0
  const wantY = steering || dashMs > 0 ? dy * MAX_SPEED * boost : 0
  const follow = 1 - Math.exp(-dt * (steering || dashMs > 0 ? STEER : DRIFT))
  let vx = s.vx + (wantX - s.vx) * follow
  let vy = s.vy + (wantY - s.vy) * follow

  let x = s.x + vx * dt
  let y = s.y + vy * dt
  // The world's edge stops the fish (and its speed in that direction).
  if (x < MARGIN || x > WORLD_WIDTH - MARGIN) {
    x = Math.min(WORLD_WIDTH - MARGIN, Math.max(MARGIN, x))
    vx = 0
  }
  if (y < MARGIN || y > WORLD_HEIGHT - MARGIN) {
    y = Math.min(WORLD_HEIGHT - MARGIN, Math.max(MARGIN, y))
    vy = 0
  }
  const facing = Math.abs(vx) > 20 ? (vx > 0 ? 1 : -1) : s.facing
  return { x, y, vx, vy, facing, dashMs, cooldownMs }
}

/** Within this distance of a target counts as there. */
const ARRIVE = 20
/** Start slowing down this far from a target, so the fish settles instead of overshooting. */
const BRAKE = 260

/** Steers toward a point (minimap taps, "Take me to...", the tour): full speed, then easing in. */
export function autoSwimTo(f: FishState, to: { x: number; y: number }): Intent {
  const dx = to.x - f.x
  const dy = to.y - f.y
  const dist = Math.hypot(dx, dy)
  if (dist < ARRIVE) return { dx: 0, dy: 0, dash: false }
  const push = Math.min(1, dist / BRAKE)
  return { dx: (dx / dist) * push, dy: (dy / dist) * push, dash: false }
}

/** Where the camera should look: a little ahead of the fish, zoomed out as it speeds up. */
export function cameraTarget(f: FishState): { x: number; y: number; zoom: number } {
  const speed = Math.hypot(f.vx, f.vy)
  return {
    x: f.x + f.vx * 0.4,
    y: f.y + f.vy * 0.4,
    zoom: 1 - 0.2 * Math.min(1, speed / (MAX_SPEED * DASH_BOOST)),
  }
}
