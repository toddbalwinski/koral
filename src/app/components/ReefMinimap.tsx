import { DISTRICTS, WORLD_HEIGHT, WORLD_WIDTH } from '@/lib/reefWorld'
import type { ReefPlacement } from '@/lib/reef'

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

/**
 * The whole world at a glance: districts, everything placed, and where you are. Clicking a spot
 * swims there. (Keyboard users get the "Take me to" buttons beside it.)
 */
export function ReefMinimap({
  items,
  you,
  onGo,
}: {
  items: readonly ReefPlacement[]
  you: { x: number; y: number } | null
  onGo: (to: { x: number; y: number }) => void
}) {
  return (
    <svg
      className="reef-minimap"
      viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
      aria-hidden="true"
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        onGo({
          x: Math.round(((e.clientX - box.left) / box.width) * WORLD_WIDTH),
          y: Math.round(((e.clientY - box.top) / box.height) * WORLD_HEIGHT),
        })
      }}
    >
      {DISTRICTS.map((d) => (
        <g key={d.id}>
          <rect x={d.x} y={d.y} width={d.w} height={d.h} fill={hex(d.palette.bottom)} />
          <rect x={d.x} y={d.y + d.h - 160} width={d.w} height={160} fill={hex(d.palette.ground)} />
          <text x={d.x + d.w / 2} y={d.y + 260} textAnchor="middle" className="reef-minimap-name">
            {d.name}
          </text>
        </g>
      ))}
      {items
        .filter((p) => p.x !== null && p.y !== null)
        .map((p) => (
          <circle
            key={p.id}
            cx={p.x!}
            cy={p.y!}
            r={p.plotId ? 70 : 40}
            className="reef-minimap-thing"
          />
        ))}
      {you && <circle cx={you.x} cy={you.y} r={110} className="reef-minimap-you" />}
    </svg>
  )
}
