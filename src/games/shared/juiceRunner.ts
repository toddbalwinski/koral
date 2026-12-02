import type { GameObjects, Scene } from 'phaser'
import { gameFont } from '@/games/shared/constants'
import { POOL_SIZE } from '@/games/shared/juice'
import type { ComboTier, EffectPlan } from '@/games/shared/juice'

// Plays effect plans (juice.ts) in a scene. The only place in the games that shakes the camera
// or emits particles (context/game-design.md §4). Cheap by design: one small texture generated
// once per game, one particle emitter per scene capped at POOL_SIZE, a few short tweens.

const DOT = 'juice-dot'

/** Anything with a position and scale, e.g. a choice's container. */
type Movable = GameObjects.GameObject & {
  x: number
  y: number
  scaleX: number
  scaleY: number
}

type Kind = 'burst' | 'ring' | 'confetti'

const KIND_CONFIG = {
  burst: { speed: { min: 120, max: 260 }, angle: { min: 0, max: 360 }, gravityY: 0 },
  ring: { speed: 260, angle: { min: 0, max: 360 }, gravityY: 0 },
  // Thrown up from the bottom edge, then falling.
  confetti: { speed: { min: 320, max: 520 }, angle: { min: 245, max: 295 }, gravityY: 520 },
}

export type PlayOptions = {
  /** Where particles and the pop-up start (world coordinates). */
  x: number
  y: number
  /** The object to squash, wobble, or pulse. */
  target?: Movable
  /** A choice's container: the ✓/✗ badge is added to it at `badgeAt` (local coordinates). */
  badgeIn?: GameObjects.Container
  badgeAt?: { x: number; y: number }
  /** Pop-up text, e.g. "+850", and where it starts (default: x, y). */
  popup?: string
  popupAt?: { x: number; y: number }
  /** A banner (notice or title) to pop in. */
  banner?: GameObjects.GameObject & { scale: number }
}

export type Juice = {
  play(plan: EffectPlan, options: PlayOptions): void
  /** The HUD's combo badge; call after every graded answer. */
  setCombo(tier: ComboTier, streak: number, plan: EffectPlan | null): void
}

/**
 * Sets up effects for a scene. `depth` keeps effects below the prompt box (§4.4);
 * `comboAt` is where the combo badge sits in the HUD, or null for a scene with its own
 * streak display.
 */
export function createJuice(
  scene: Scene,
  options: { depth: number; comboAt: { x: number; y: number } | null },
): Juice {
  if (!scene.textures.exists(DOT)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false)
    g.fillStyle(0xffffff, 1).fillCircle(6, 6, 6)
    g.generateTexture(DOT, 12, 12)
    g.destroy()
  }

  let kind: Kind = 'burst'
  let tints = ''
  const emitter = scene.add
    .particles(0, 0, DOT, {
      emitting: false,
      maxAliveParticles: POOL_SIZE,
      lifespan: 500,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: 0xffffff,
      ...KIND_CONFIG.burst,
    })
    .setDepth(options.depth)

  const combo = scene.add
    .text(options.comboAt?.x ?? 0, options.comboAt?.y ?? 0, '', {
      fontFamily: gameFont(),
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#062c55',
      backgroundColor: '#ffc94d',
      padding: { x: 12, y: 4 },
    })
    .setOrigin(0.5)
    .setDepth(options.depth + 1)
    .setScale(0)
    .setVisible(options.comboAt !== null)

  function burst(plan: NonNullable<EffectPlan['particles']>, x: number, y: number) {
    const key = plan.tints.join(',')
    if (plan.kind !== kind || key !== tints) {
      kind = plan.kind
      tints = key
      emitter.updateConfig({ ...KIND_CONFIG[kind], tint: plan.tints, lifespan: plan.lifespanMs })
    }
    emitter.explode(plan.count, x, y)
  }

  function badge(container: GameObjects.Container, at: { x: number; y: number }, ok: boolean) {
    const glyph = ok ? '✓' : '✗' // taste-skill-ignore: text marks in the game font
    const mark = scene.add
      .text(at.x, at.y, glyph, {
        fontFamily: gameFont(),
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: ok ? '#1e8449' : '#c0392b',
        padding: { x: 8, y: 0 },
      })
      .setOrigin(0.5)
      .setAlpha(0)
    container.add(mark)
    scene.tweens.add({ targets: mark, alpha: 1, duration: 150 })
  }

  return {
    play(plan, o) {
      const { target } = o
      if (plan.squash && target) {
        const { scaleX, scaleY } = target
        scene.tweens.chain({
          targets: target,
          tweens: [
            {
              scaleX: scaleX * plan.squash.scaleX,
              scaleY: scaleY * plan.squash.scaleY,
              duration: plan.squash.inMs,
              delay: plan.hitPauseMs,
              ease: 'Quad.easeOut',
            },
            { scaleX, scaleY, duration: plan.squash.outMs, ease: 'Back.easeOut' },
          ],
        })
      }
      if (plan.wobble && target) {
        scene.tweens.add({
          targets: target,
          x: target.x + plan.wobble.px,
          duration: plan.wobble.ms / (plan.wobble.swings * 2),
          yoyo: true,
          repeat: plan.wobble.swings - 1,
        })
      }
      if (plan.pulse && target) {
        scene.tweens.add({
          targets: target,
          scaleX: target.scaleX * plan.pulse.scale,
          scaleY: target.scaleY * plan.pulse.scale,
          duration: plan.pulse.ms / 2,
          yoyo: true,
          repeat: plan.pulse.times - 1,
        })
      }
      if (plan.particles) {
        const { x, y } = o
        const fire = () => burst(plan.particles!, x, y)
        if (plan.hitPauseMs) scene.time.delayedCall(plan.hitPauseMs, fire)
        else fire()
      }
      if (plan.popup && o.popup) {
        const at = o.popupAt ?? { x: o.x, y: o.y }
        const text = scene.add
          .text(at.x, at.y, o.popup, {
            fontFamily: gameFont(),
            fontSize: '42px',
            fontStyle: 'bold',
            color: '#2ecc71',
          })
          .setOrigin(0.5)
          .setStroke('#ffffff', 6)
          .setDepth(options.depth + 1)
          .setScale(plan.popup.scale)
        scene.tweens.add({
          targets: text,
          y: at.y - plan.popup.risePx,
          alpha: 0,
          delay: plan.popup.stayMs,
          duration: plan.popup.ms,
          onComplete: () => text.destroy(),
        })
      }
      if (plan.banner && o.banner) {
        o.banner.scale = 0.6
        scene.tweens.add({
          targets: o.banner,
          scale: 1,
          duration: plan.banner.ms,
          ease: 'Back.easeOut',
        })
      }
      if (plan.badge && o.badgeIn)
        badge(o.badgeIn, o.badgeAt ?? { x: 0, y: 0 }, plan.badge === 'check')
      if (plan.shake) scene.cameras.main.shake(plan.shake.ms, plan.shake.intensity)
    },

    setCombo(tier, streak, plan) {
      if (!options.comboAt) return
      scene.tweens.killTweensOf(combo)
      if (tier > 0) combo.setText(`${streak} in a row!`)
      // Bigger badge for higher tiers.
      const size = tier === 0 ? 0 : 0.85 + tier * 0.15
      if (!plan?.combo) {
        combo.setScale(size)
        return
      }
      if (plan.combo.to === 0) {
        scene.tweens.add({ targets: combo, scale: 0, duration: plan.combo.ms })
      } else if (plan.combo.yoyo) {
        combo.setScale(size)
        scene.tweens.add({
          targets: combo,
          scale: size * plan.combo.to,
          duration: plan.combo.ms,
          yoyo: true,
        })
      } else {
        scene.tweens.add({ targets: combo, scale: size, duration: plan.combo.ms })
      }
    },
  }
}
