import type { Avatar } from '@/lib/avatars'
import { FISH_H, FISH_W, fishShapes } from '@/lib/fishShapes'

/** A student's fish as an SVG: the same shapes the reef world paints into its texture. */
export function FishSvg({ avatar, label }: { avatar: Avatar; label?: string }) {
  return (
    <svg
      viewBox={`0 0 ${FISH_W} ${FISH_H}`}
      className="fish-svg"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {fishShapes(avatar).map((s, i) =>
        s.t === 'ellipse' ? (
          <ellipse
            key={i}
            cx={s.x}
            cy={s.y}
            rx={s.w / 2}
            ry={s.h / 2}
            fill={s.fill}
            opacity={s.alpha}
          />
        ) : s.t === 'circle' ? (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} opacity={s.alpha} />
        ) : (
          <polygon
            key={i}
            points={s.pts.map((p) => p.join(',')).join(' ')}
            fill={s.fill}
            opacity={s.alpha}
          />
        ),
      )}
    </svg>
  )
}
