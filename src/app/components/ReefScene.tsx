import { useId } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react'
import {
  REEF_HEIGHT,
  REEF_WIDTH,
  pictureToWorld,
  reefCatalogItem,
  reefPoint,
  worldToPicture,
} from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

// Each item is drawn flat in the sea palette around its own centre (0, 0), so it can go anywhere
// on the 400 x 200 reef. `color` fills and strokes the shapes that don't set their own.
type Drawing = { color: string; draw: ReactElement }

const at = (cx: number, cy: number, draw: ReactElement) => (
  <g transform={`translate(${-cx} ${-cy})`}>{draw}</g>
)

const DRAWINGS: Record<string, Drawing> = {
  seagrass: {
    color: '#3f9d5d',
    draw: at(
      42,
      140,
      <>
        <path d="M30 172 Q24 140 34 112" fill="none" strokeWidth="5" strokeLinecap="round" />
        <path d="M40 172 Q44 136 36 104" fill="none" strokeWidth="5" strokeLinecap="round" />
        <path d="M50 172 Q58 146 52 120" fill="none" strokeWidth="5" strokeLinecap="round" />
      </>,
    ),
  },
  'brain-coral': {
    color: '#ff8fa3',
    draw: at(
      96,
      164,
      <>
        <ellipse cx="96" cy="164" rx="26" ry="16" />
        <path d="M78 162 Q86 154 94 162 T110 162" fill="none" stroke="#e5566f" strokeWidth="2" />
      </>,
    ),
  },
  clownfish: {
    color: '#ff7f45',
    draw: at(
      160,
      92,
      <>
        <path d="M150 92 L138 84 L138 100 Z" />
        <ellipse cx="164" cy="92" rx="18" ry="10" />
        <rect x="160" y="82" width="4" height="20" fill="#fff" stroke="none" />
        <circle cx="175" cy="89" r="2" fill="#062c55" stroke="none" />
      </>,
    ),
  },
  starfish: {
    color: '#ffb347',
    draw: at(
      214,
      155,
      <path d="M214 168 L218 158 L228 158 L220 152 L223 142 L214 148 L205 142 L208 152 L200 158 L210 158 Z" />,
    ),
  },
  'staghorn-coral': {
    color: '#ff7f6e',
    draw: at(
      262,
      148,
      <path
        d="M262 174 L262 140 M262 156 L250 140 M262 150 L276 132 M276 132 L276 120 M250 140 L246 126"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
      />,
    ),
  },
  'blue-tang': {
    color: '#2f7fd1',
    draw: at(
      294,
      60,
      <>
        <path d="M300 60 L312 52 L312 68 Z" fill="#ffc94d" stroke="none" />
        <ellipse cx="290" cy="60" rx="16" ry="10" />
        <circle cx="281" cy="57" r="2" fill="#062c55" stroke="none" />
      </>,
    ),
  },
  kelp: {
    color: '#2e8b57',
    draw: at(
      356,
      110,
      <path
        d="M354 176 Q340 140 356 110 Q370 80 352 44"
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
      />,
    ),
  },
  'sea-fan': {
    color: '#e8604f',
    draw: at(138, 150, <path d="M138 174 L118 128 Q138 112 158 128 Z" />),
  },
  seahorse: {
    color: '#f2c14e',
    draw: at(
      330,
      122,
      <path
        d="M330 120 Q318 116 320 104 Q322 94 332 96 Q340 98 336 110 Q334 124 338 136 Q340 146 330 148 Q324 144 330 140"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
      />,
    ),
  },
  minnows: {
    color: '#cfe8f0',
    draw: at(
      75,
      51,
      <>
        <ellipse cx="60" cy="50" rx="7" ry="3" />
        <ellipse cx="76" cy="44" rx="7" ry="3" />
        <ellipse cx="74" cy="58" rx="7" ry="3" />
        <ellipse cx="90" cy="52" rx="7" ry="3" />
      </>,
    ),
  },
  octopus: {
    color: '#e5566f',
    draw: at(
      230,
      90,
      <>
        <ellipse cx="226" cy="74" rx="16" ry="14" />
        <path
          d="M214 84 Q208 100 214 108 M222 86 Q220 104 226 110 M232 86 Q236 104 240 106 M238 82 Q248 96 250 102"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="221" cy="72" r="2.5" fill="#062c55" stroke="none" />
        <circle cx="231" cy="72" r="2.5" fill="#062c55" stroke="none" />
      </>,
    ),
  },
  'sea-turtle': {
    color: '#4caf6e',
    draw: at(
      132,
      52,
      <>
        <ellipse cx="128" cy="48" rx="20" ry="13" />
        <circle cx="152" cy="46" r="6" />
        <ellipse cx="118" cy="62" rx="7" ry="4" />
        <ellipse cx="138" cy="62" rx="7" ry="4" />
        <path d="M118 44 L128 38 L138 44 L128 52 Z" fill="#2e8b57" stroke="none" />
      </>,
    ),
  },
  'treasure-chest': {
    color: '#8b5a2b',
    draw: (
      <>
        <rect x="-17" y="-6" width="34" height="18" rx="2" />
        <path d="M-17 -6 Q0 -20 17 -6 Z" fill="#a86b33" stroke="none" />
        <rect x="-17" y="-2" width="34" height="3" fill="#f2c14e" stroke="none" />
        <rect x="-3" y="-4" width="6" height="8" rx="1" fill="#f2c14e" stroke="none" />
        <circle cx="-9" cy="-12" r="2" fill="#ffe28a" stroke="none" />
        <circle cx="6" cy="-13" r="2.5" fill="#ffe28a" stroke="none" />
      </>
    ),
  },
  sandcastle: {
    color: '#e9c98b',
    draw: (
      <>
        <rect x="-22" y="-8" width="44" height="20" />
        <rect x="-22" y="-16" width="10" height="8" />
        <rect x="-5" y="-22" width="10" height="14" />
        <rect x="12" y="-16" width="10" height="8" />
        <path d="M-4 12 L-4 3 Q0 -2 4 3 L4 12 Z" fill="#b8925a" stroke="none" />
        <path d="M0 -22 L0 -32 L8 -29 L0 -26" fill="#ff7f6e" stroke="#7a5a2e" strokeWidth="1" />
      </>
    ),
  },
  shipwreck: {
    color: '#6b4426',
    draw: (
      <>
        <path d="M-40 0 L36 -10 L30 14 L-34 18 Z" />
        <path
          d="M-6 -4 L4 -40"
          fill="none"
          stroke="#5a381e"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M4 -40 L22 -30 L6 -24 Z" fill="#cfe8f0" stroke="none" opacity="0.7" />
        <circle cx="-18" cy="6" r="3.5" fill="#062c55" stroke="none" />
        <circle cx="0" cy="4" r="3.5" fill="#062c55" stroke="none" />
        <circle cx="18" cy="2" r="3.5" fill="#062c55" stroke="none" />
      </>
    ),
  },
}

/** A single item drawn on its own (for the shop's cards). */
export function ReefItemIcon({ itemId }: { itemId: string }) {
  const drawing = DRAWINGS[itemId]
  if (!drawing) {
    const item = reefCatalogItem(itemId)
    // Buildings are drawn in the world scene: the shop shows a picture of that same art
    // (public/reef/<id>.png, made by scripts/reef-icons.mjs).
    if (item && item.kind !== 'water') {
      return <img className="reef-icon reef-icon--building" src={`/reef/${item.id}.png`} alt="" />
    }
    return <WaterSwatch itemId={itemId} />
  }
  return (
    <svg className="reef-icon" viewBox="-40 -40 80 80" aria-hidden="true">
      <g fill={drawing.color} stroke={drawing.color}>
        {drawing.draw}
      </g>
    </svg>
  )
}

const WATER: Record<string, { top: string; bottom: string; sand: string }> = {
  deep: { top: '#1d6fa8', bottom: '#0b4f8a', sand: '#f2d7a6' },
  sunlit: { top: '#5fd3e0', bottom: '#1497b0', sand: '#f7e3b8' },
  twilight: { top: '#5b4aa8', bottom: '#1c1a52', sand: '#c9b48c' },
  'glow-night': { top: '#0b2350', bottom: '#030b1c', sand: '#5d6b80' },
}

function WaterSwatch({ itemId }: { itemId: string }) {
  const water = WATER[itemId] ?? WATER.deep
  return (
    <svg className="reef-icon" viewBox="0 0 80 80" aria-hidden="true">
      <rect width="80" height="80" rx="10" fill={water.bottom} />
      <rect width="80" height="40" rx="10" fill={water.top} />
      <path d="M0 62 Q40 54 80 62 V80 H0 Z" fill={water.sand} />
    </svg>
  )
}

/** Scale for each level: level 3 is noticeably bigger and glows. */
const LEVEL_SCALE = [1, 1.3, 1.6]

type ReefSceneProps = {
  items: readonly ReefPlacement[]
  water: string
  /** Read by screen readers. */
  label: string
  selectedId?: string | null
  /** Makes each item a button. */
  onItemClick?: (item: ReefPlacement) => void
  /** Makes the whole reef a place to put something; gets reef coordinates. */
  onSpotClick?: (spot: { x: number; y: number }) => void
}

/** The class reef: its water, sand, and everything students have put on it. */
export function ReefScene({
  items,
  water,
  label,
  selectedId,
  onItemClick,
  onSpotClick,
}: ReefSceneProps) {
  const gradient = useId()
  const colors = WATER[water] ?? WATER.deep
  // Further down is nearer: draw from the top of the picture down so lower things overlap.
  // Positions are in world units; this picture is the middle of Home Reef. Things outside it
  // (buildings on plots) only show in the world scene.
  const placed = items
    .filter((i) => i.x !== null && i.y !== null && DRAWINGS[i.itemId])
    .map((item) => ({ item, at: worldToPicture(item.x!, item.y!) }))
    .filter(({ at }) => at.x >= 0 && at.x <= REEF_WIDTH && at.y >= 0 && at.y <= REEF_HEIGHT)
    .sort((a, b) => a.at.y - b.at.y)
  return (
    <svg
      className={onSpotClick ? 'reef-scene reef-scene--placing' : 'reef-scene'}
      viewBox={`0 0 ${REEF_WIDTH} ${REEF_HEIGHT}`}
      role={onItemClick ? 'group' : 'img'}
      aria-label={label}
      onClick={
        onSpotClick
          ? (e) => {
              const at = reefPoint(e.currentTarget, e.clientX, e.clientY)
              onSpotClick(pictureToWorld(at.x, at.y))
            }
          : undefined
      }
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.top} />
          <stop offset="1" stopColor={colors.bottom} />
        </linearGradient>
      </defs>
      <rect width={REEF_WIDTH} height={REEF_HEIGHT} fill={`url(#${gradient})`} />
      {water === 'sunlit' && (
        <g fill="#ffffff" opacity="0.13">
          <path d="M60 0 L90 0 L40 170 L20 170 Z" />
          <path d="M180 0 L200 0 L170 170 L150 170 Z" />
          <path d="M300 0 L335 0 L300 170 L270 170 Z" />
        </g>
      )}
      {water === 'twilight' && (
        <g fill="#ffe9a8" opacity="0.5">
          <circle cx="340" cy="26" r="12" />
        </g>
      )}
      {water === 'glow-night' && (
        <g fill="#7fffe0" opacity="0.7">
          {[
            [40, 30],
            [110, 70],
            [190, 24],
            [260, 60],
            [330, 34],
            [370, 90],
            [80, 120],
            [230, 110],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" />
          ))}
        </g>
      )}
      {/* Scenery under everything, so a reef with few things on it still looks like a place:
          distant ridges, a few bubbles, and pebbles and ripples on the sand. Static, and the same
          for every water (tinted by it). */}
      <g aria-hidden="true" pointerEvents="none">
        {water === 'deep' && (
          <g fill="#ffffff" opacity="0.07">
            <path d="M70 0 L100 0 L60 170 L40 170 Z" />
            <path d="M230 0 L250 0 L225 170 L205 170 Z" />
            <path d="M330 0 L360 0 L335 170 L310 170 Z" />
          </g>
        )}
        <path
          d="M0 146 Q30 118 64 134 T128 124 T196 138 T262 116 T330 132 T400 120 V200 H0 Z"
          fill="#000000"
          opacity="0.14"
        />
        <path
          d="M0 162 Q50 140 104 156 T214 148 T318 154 T400 146 V200 H0 Z"
          fill="#000000"
          opacity="0.1"
        />
        <g fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.35">
          <circle cx="52" cy="96" r="3" />
          <circle cx="58" cy="78" r="2" />
          <circle cx="48" cy="62" r="1.5" />
          <circle cx="352" cy="110" r="3" />
          <circle cx="346" cy="88" r="2" />
          <circle cx="250" cy="44" r="1.6" />
        </g>
      </g>
      <path d="M0 172 Q100 160 200 170 T400 166 V200 H0 Z" fill={colors.sand} />
      <g aria-hidden="true" pointerEvents="none">
        <g fill="none" stroke="#000000" strokeWidth="1" opacity="0.08">
          <path d="M20 184 Q60 178 100 184" />
          <path d="M150 190 Q200 184 250 190" />
          <path d="M290 182 Q330 176 370 182" />
        </g>
        <g fill="#000000" opacity="0.13">
          <ellipse cx="74" cy="178" rx="5" ry="2.5" />
          <ellipse cx="82" cy="181" rx="3" ry="1.6" />
          <ellipse cx="236" cy="183" rx="4" ry="2" />
          <ellipse cx="318" cy="191" rx="6" ry="2.6" />
          <ellipse cx="130" cy="194" rx="3.5" ry="1.8" />
        </g>
        <path d="M184 178 q4 -7 8 0 z" fill="#ffffff" opacity="0.45" />
      </g>
      {placed.map(({ item, at }) => {
        const drawing = DRAWINGS[item.itemId]
        const name = reefCatalogItem(item.itemId)?.name ?? 'Something'
        const scale = LEVEL_SCALE[item.level - 1] ?? 1
        const who = item.mine ? 'you' : (item.addedBy ?? 'a classmate')
        const interactive = onItemClick !== undefined
        return (
          <g
            key={item.id}
            transform={`translate(${at.x} ${at.y}) scale(${scale})`}
            className={item.id === selectedId ? 'reef-item reef-item--selected' : 'reef-item'}
            {...(interactive && {
              role: 'button',
              tabIndex: 0,
              'aria-label': `${name}, level ${item.level}, added by ${who}`,
              'aria-pressed': item.id === selectedId,
              onClick: (e: MouseEvent) => {
                e.stopPropagation()
                onItemClick(item)
              },
              // Focus selects, so the dashed ring shows keyboard users where they are.
              onFocus: () => onItemClick(item),
              onKeyDown: (e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onItemClick(item)
                }
              },
            })}
          >
            {item.level >= 3 && <circle r="30" fill="#ffffff" opacity="0.16" stroke="none" />}
            {item.id === selectedId && (
              <circle r="30" fill="none" stroke="#ffffff" strokeWidth="2" strokeDasharray="5 4" />
            )}
            <g fill={drawing.color} stroke={drawing.color}>
              {drawing.draw}
            </g>
          </g>
        )
      })}
    </svg>
  )
}
