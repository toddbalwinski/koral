import { useEffect, useRef, useState } from 'react'
import { DISTRICTS, WORLD_HEIGHT, WORLD_WIDTH, districtAt } from '@/lib/reefWorld'
import type { ReefPlacement } from '@/lib/reef'

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`

/**
 * The whole world at a glance: districts, everything placed, and where you are. Pointing at it opens
 * it up, with every district named; clicking a spot swims there. On a touch screen the first tap
 * opens it and the next one goes. (Keyboard users get the "Go to" list.)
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
  const map = useRef<SVGSVGElement>(null)
  const [open, setOpen] = useState(false)
  const youAreIn = you && districtAt(you.x, you.y)
  // Touch has no "pointer left": a tap anywhere else closes it.
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!map.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [open])

  return (
    <svg
      ref={map}
      className={open ? 'reef-minimap reef-minimap--open' : 'reef-minimap'}
      viewBox={`0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}`}
      aria-hidden="true"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      onClick={(e) => {
        if (!open) return setOpen(true)
        const box = e.currentTarget.getBoundingClientRect()
        onGo({
          x: Math.round(((e.clientX - box.left) / box.width) * WORLD_WIDTH),
          y: Math.round(((e.clientY - box.top) / box.height) * WORLD_HEIGHT),
        })
      }}
    >
      {DISTRICTS.map((d) => (
        <g key={d.id} className={d.id === youAreIn ? 'reef-minimap-here' : undefined}>
          <rect x={d.x} y={d.y} width={d.w} height={d.h} fill={hex(d.palette.bottom)} />
          <rect x={d.x} y={d.y + d.h - 160} width={d.w} height={160} fill={hex(d.palette.ground)} />
          <rect x={d.x} y={d.y} width={d.w} height={d.h} className="reef-minimap-edge" />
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
      {/* Over the things, so every name stays readable. */}
      {DISTRICTS.map((d) => (
        <text
          key={d.id}
          x={d.x + d.w / 2}
          y={d.y + 225}
          textAnchor="middle"
          className="reef-minimap-name"
        >
          {d.name}
        </text>
      ))}
      {you && <circle cx={you.x} cy={you.y} r={110} className="reef-minimap-you" />}
    </svg>
  )
}
