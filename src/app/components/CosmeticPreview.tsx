import type { ReactElement } from 'react'
import type { CosmeticLook, CosmeticSlot } from '@/lib/cosmetics'

const hex = (colour: number) => `#${colour.toString(16).padStart(6, '0')}`

// What each scene draws without a cosmetic (the COLOR tables in the games).
const CLASSIC: Record<CosmeticSlot, CosmeticLook> = {
  'reef-shell': { shell: 0x2e7d4f, shellEdge: 0x1b4d30, shellInner: 0x4caf6e },
  'boat-sail': { sail: [0xffffff] },
  'boat-hull': { hull: 0x8a5a34 },
  'fish-burst': { tints: [0x1fb5c9, 0xffffff] },
  'target-rings': { outer: 0xff7f6e, inner: 0xffffff },
  'target-cursor': { color: 0xffffff },
}

const one = (look: CosmeticLook, key: string) => hex(look[key] as number)
const many = (look: CosmeticLook, key: string) => (look[key] as number[]).map(hex)

function Boat({ hull, sail }: { hull: string; sail: readonly string[] }) {
  const band = 46 / sail.length
  return (
    <>
      <path d="M0 78 Q15 72 30 78 T60 78 T90 78 T120 78 V100 H0 Z" fill="#0b4f8a" />
      <clipPath id={`sail-${sail.join('').replaceAll('#', '')}`}>
        <path d="M62 14 Q98 34 96 60 H62 Z" />
      </clipPath>
      <g clipPath={`url(#sail-${sail.join('').replaceAll('#', '')})`}>
        {sail.map((colour, i) => (
          <rect key={i} x="60" y={14 + i * band} width="40" height={band + 0.5} fill={colour} />
        ))}
      </g>
      <path d="M62 14 Q98 34 96 60 H62 Z" fill="none" stroke="#062c55" strokeWidth="2" />
      <path d="M54 26 V60 H34 Z" fill="#fff" stroke="#062c55" strokeWidth="2" />
      <path d="M58 8 V66" stroke="#5a3a1e" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M22 64 H102 Q98 86 82 86 H42 Q26 86 22 64 Z"
        fill={hull}
        stroke="#062c55"
        strokeWidth="2"
      />
      <path d="M26 71 H99" stroke="rgb(255 255 255 / 0.45)" strokeWidth="3" />
    </>
  )
}

const DRAW: Record<CosmeticSlot, (look: CosmeticLook) => ReactElement> = {
  // The turtle from above, as it swims in Reef Runner.
  'reef-shell': (look) => (
    <>
      <g fill="#3f9e5b">
        <ellipse cx="34" cy="30" rx="18" ry="8" transform="rotate(35 34 30)" />
        <ellipse cx="86" cy="30" rx="18" ry="8" transform="rotate(-35 86 30)" />
        <ellipse cx="38" cy="80" rx="12" ry="6" transform="rotate(-40 38 80)" />
        <ellipse cx="82" cy="80" rx="12" ry="6" transform="rotate(40 82 80)" />
      </g>
      <circle cx="60" cy="18" r="12" fill="#6cc785" />
      <circle cx="55" cy="14" r="2" fill="#062c55" />
      <circle cx="65" cy="14" r="2" fill="#062c55" />
      <ellipse cx="60" cy="56" rx="29" ry="33" fill={one(look, 'shellEdge')} />
      <ellipse cx="60" cy="56" rx="24" ry="28" fill={one(look, 'shell')} />
      <path d="M60 38 L73 47 V64 L60 73 L47 64 V47 Z" fill={one(look, 'shellInner')} />
      <path
        d="M60 28 V38 M73 47 L82 41 M73 64 L82 71 M60 73 V84 M47 64 L38 71 M47 47 L38 41"
        stroke={one(look, 'shellInner')}
        strokeWidth="3"
      />
    </>
  ),
  'boat-sail': (look) => (
    <Boat hull={one(CLASSIC['boat-hull'], 'hull')} sail={many(look, 'sail')} />
  ),
  'boat-hull': (look) => (
    <Boat hull={one(look, 'hull')} sail={many(CLASSIC['boat-sail'], 'sail')} />
  ),
  // A caught fish, with the bubbles that burst out of it.
  'fish-burst': (look) => {
    const tints = many(look, 'tints')
    const bubbles = [
      [18, 26, 9],
      [34, 12, 6],
      [62, 10, 9],
      [92, 16, 7],
      [106, 38, 10],
      [102, 70, 7],
      [80, 88, 9],
      [50, 88, 7],
      [22, 76, 10],
      [10, 52, 6],
    ]
    return (
      <>
        <path d="M44 50 L28 38 V62 Z" fill="#ff7f6e" />
        <ellipse cx="62" cy="50" rx="24" ry="15" fill="#ff7f6e" />
        <circle cx="75" cy="46" r="4" fill="#fff" />
        <circle cx="76" cy="46" r="2" fill="#062c55" />
        {bubbles.map(([x, y, r], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={r}
            fill={tints[i % tints.length]}
            stroke="rgb(6 44 85 / 0.35)"
          />
        ))}
      </>
    )
  },
  'target-rings': (look) => (
    <>
      <path d="M60 88 V100" stroke="#8a5a34" strokeWidth="8" />
      {[40, 30, 20, 10].map((r, i) => (
        <circle
          key={r}
          cx="60"
          cy="48"
          r={r}
          fill={one(look, i % 2 === 0 ? 'outer' : 'inner')}
          stroke="rgb(6 44 85 / 0.25)"
        />
      ))}
    </>
  ),
  // The crosshair that follows the pointer, over a plain target.
  'target-cursor': (look) => (
    <>
      {[34, 24, 14].map((r, i) => (
        <circle key={r} cx="60" cy="50" r={r} fill={i % 2 === 0 ? '#2c6fa0' : '#0b4f8a'} />
      ))}
      <g fill="none" stroke={one(look, 'color')} strokeWidth="5" strokeLinecap="round">
        <circle cx="60" cy="50" r="20" />
        <path d="M60 18 V36 M60 64 V82 M28 50 H46 M74 50 H92" />
      </g>
    </>
  ),
}

/** A picture of what an item changes in its game, in the item's colours (null: the classic look). */
export function CosmeticPreview({ slot, look }: { slot: CosmeticSlot; look: CosmeticLook | null }) {
  return (
    <svg className="shop-preview" viewBox="0 0 120 100" aria-hidden="true">
      <rect width="120" height="100" fill={slot === 'target-cursor' ? '#0b4f8a' : '#bfe6ef'} />
      {DRAW[slot](look ?? CLASSIC[slot])}
    </svg>
  )
}
