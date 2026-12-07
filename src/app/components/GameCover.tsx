import type { ReactElement } from 'react'
import { GAME_TEMPLATE_LIST, playableTemplate } from '@/games/templates'
import type { GameTemplateId } from '@/lib/types'

/**
 * Flat cover art for each game type, drawn in the brand's sea colours. Decorative: the game's
 * name is always written next to it. Fills its box (slice), so one drawing works as a
 * thumbnail in a teacher's list and as the big picture on a student's card.
 */
const COVERS: Record<GameTemplateId, ReactElement> = {
  'target-shoot': (
    <>
      <rect width="160" height="100" fill="#0b4f8a" />
      <circle cx="104" cy="50" r="36" fill="#fff" />
      <circle cx="104" cy="50" r="27" fill="#ff7f6e" />
      <circle cx="104" cy="50" r="18" fill="#fff" />
      <circle cx="104" cy="50" r="9" fill="#ff7f6e" />
      <circle cx="30" cy="74" r="5" fill="#1fb5c9" />
      <circle cx="44" cy="58" r="3" fill="#1fb5c9" />
      <circle cx="36" cy="30" r="7" fill="#1fb5c9" />
    </>
  ),
  'fish-catch': (
    <>
      <rect width="160" height="100" fill="#1fb5c9" />
      <path d="M58 50 L36 34 L36 66 Z" fill="#ff7f6e" />
      <ellipse cx="86" cy="50" rx="34" ry="19" fill="#ff7f6e" />
      <circle cx="104" cy="45" r="5" fill="#fff" />
      <circle cx="105" cy="45" r="2.5" fill="#062c55" />
      <path d="M140 80 L130 73 L130 87 Z" fill="#062c55" />
      <ellipse cx="146" cy="80" rx="10" ry="6" fill="#062c55" />
      <circle cx="132" cy="22" r="4" fill="#e6f8fb" />
      <circle cx="142" cy="34" r="2.5" fill="#e6f8fb" />
    </>
  ),
  'boat-race': (
    <>
      <rect width="160" height="100" fill="#e6f8fb" />
      <path d="M0 62 Q20 56 40 62 T80 62 T120 62 T160 62 V100 H0 Z" fill="#0b4f8a" />
      <path d="M70 14 L70 54 L100 54 Z" fill="#ff7f6e" />
      <path d="M50 58 L110 58 L100 70 L60 70 Z" fill="#062c55" />
      <path d="M128 36 L128 56 L142 56 Z" fill="#1fb5c9" />
      <path d="M120 58 L148 58 L143 64 L125 64 Z" fill="#062c55" />
    </>
  ),
  'bubble-pop': (
    <>
      <rect width="160" height="100" fill="#1fb5c9" />
      <ellipse cx="80" cy="104" rx="110" ry="16" fill="#f3e3b5" />
      <circle cx="58" cy="52" r="26" fill="#fff" stroke="#ff7f6e" strokeWidth="5" />
      <circle cx="112" cy="36" r="18" fill="#fff" stroke="#ffc94d" strokeWidth="4" />
      <ellipse cx="48" cy="40" rx="7" ry="4" fill="#e6f8fb" transform="rotate(-35 48 40)" />
      <circle cx="122" cy="74" r="6" fill="#e6f8fb" />
      <circle cx="26" cy="20" r="4" fill="#e6f8fb" />
    </>
  ),
  'pearl-drop': (
    <>
      <rect width="160" height="100" fill="#2bb3c0" />
      <ellipse cx="80" cy="104" rx="110" ry="16" fill="#f3e3b5" />
      <circle cx="50" cy="30" r="13" fill="#fdf8ef" stroke="#ff7f6e" strokeWidth="4" />
      <circle cx="110" cy="46" r="13" fill="#fdf8ef" stroke="#8f7bff" strokeWidth="4" />
      <ellipse cx="110" cy="82" rx="30" ry="10" fill="#f6b8c8" stroke="#d77b98" strokeWidth="2" />
      <ellipse cx="110" cy="72" rx="28" ry="7" fill="#f9cdd8" transform="rotate(-12 110 72)" />
    </>
  ),
  'angler-light': (
    <>
      <rect width="160" height="100" fill="#06203d" />
      <circle cx="104" cy="34" r="30" fill="#fff2b0" opacity="0.18" />
      <ellipse cx="72" cy="62" rx="26" ry="19" fill="#3d4f7a" />
      <path d="M48 62 L36 52 L36 72 Z" fill="#3d4f7a" />
      <path d="M78 46 Q88 28 102 34" stroke="#3d4f7a" strokeWidth="3" fill="none" />
      <circle cx="104" cy="34" r="5" fill="#fff2b0" />
      <circle cx="80" cy="56" r="4" fill="#fff" />
      <ellipse cx="126" cy="74" rx="16" ry="8" fill="#ffc94d" opacity="0.7" />
    </>
  ),
  'reef-defense': (
    <>
      <rect width="160" height="100" fill="#0a4a80" />
      <rect y="84" width="160" height="16" fill="#f0dfb0" />
      <path d="M0 84 Q14 40 28 84 Z" fill="#ff7f6e" />
      <path d="M14 84 Q30 52 42 84 Z" fill="#8f7bff" />
      <rect x="66" y="56" width="16" height="28" rx="6" fill="#ff8f6e" />
      <rect x="110" y="56" width="16" height="28" rx="6" fill="#ff8f6e" />
      <circle cx="74" cy="56" r="7" fill="#ffd0c2" />
      <circle cx="118" cy="56" r="7" fill="#ffd0c2" />
      <circle cx="96" cy="38" r="5" fill="#e6f8fb" opacity="0.8" />
      <circle cx="122" cy="26" r="11" fill="#7a4fd1" />
      <path
        d="M122 10 L124 15 L131 13 L128 19 L136 22 L129 25 L134 31 L127 31 L126 38 L121 33 L116 38 L115 31 L108 31 L113 25 L106 22 L114 19 L111 13 L118 15 Z"
        fill="#7a4fd1"
      />
    </>
  ),
  'puffer-launch': (
    <>
      <rect width="160" height="100" fill="#2bb3c0" />
      <rect y="80" width="160" height="20" fill="#f3d58a" />
      <path d="M30 80 L30 62 M30 64 L20 48 M30 64 L40 48" stroke="#ff7f6e" strokeWidth="6" />
      <path
        d="M50 44 Q76 6 104 34"
        stroke="#fff"
        strokeWidth="2"
        strokeDasharray="3 5"
        fill="none"
      />
      <circle cx="50" cy="44" r="10" fill="#ffc94d" stroke="#e0a52e" strokeWidth="3" />
      <circle cx="54" cy="41" r="2.5" fill="#062c55" />
      <rect x="96" y="56" width="40" height="24" fill="#f3d58a" stroke="#c99a3e" strokeWidth="2" />
      <rect x="104" y="38" width="24" height="18" fill="#f3d58a" stroke="#c99a3e" strokeWidth="2" />
      <path d="M116 38 L116 24 L126 28 L116 32" stroke="#8a5a2b" strokeWidth="2" fill="#8f7bff" />
    </>
  ),
  quiz: (
    <>
      <rect width="160" height="100" fill="#e6f8fb" />
      <rect x="34" y="14" width="92" height="72" rx="8" fill="#fff" />
      <rect x="46" y="28" width="56" height="7" rx="3.5" fill="#062c55" />
      <rect x="46" y="44" width="40" height="7" rx="3.5" fill="#1fb5c9" />
      <rect x="46" y="60" width="48" height="7" rx="3.5" fill="#1fb5c9" />
      <circle cx="116" cy="74" r="16" fill="#ff7f6e" />
      <path
        d="M108 74 L114 80 L125 68"
        fill="none"
        stroke="#fff"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  'reef-runner': (
    <>
      <rect width="160" height="100" fill="#062c55" />
      <rect x="10" y="70" width="12" height="30" rx="6" fill="#ff7f6e" />
      <rect x="26" y="58" width="12" height="42" rx="6" fill="#ff7f6e" />
      <rect x="128" y="64" width="12" height="36" rx="6" fill="#ff7f6e" />
      <rect x="144" y="76" width="12" height="24" rx="6" fill="#ff7f6e" />
      <ellipse cx="62" cy="58" rx="9" ry="5" fill="#7fd6e2" transform="rotate(-30 62 58)" />
      <ellipse cx="98" cy="58" rx="9" ry="5" fill="#7fd6e2" transform="rotate(30 98 58)" />
      <ellipse cx="62" cy="34" rx="9" ry="5" fill="#7fd6e2" transform="rotate(30 62 34)" />
      <ellipse cx="98" cy="34" rx="9" ry="5" fill="#7fd6e2" transform="rotate(-30 98 34)" />
      <circle cx="80" cy="18" r="8" fill="#7fd6e2" />
      <ellipse cx="80" cy="46" rx="20" ry="24" fill="#1fb5c9" />
      <path d="M80 30 L90 40 L86 54 L74 54 L70 40 Z" fill="#0e7fa6" />
    </>
  ),
}

export function GameCover({
  template,
  className = 'game-cover',
}: {
  template: GameTemplateId
  className?: string
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 160 100"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {COVERS[playableTemplate(template)]}
    </svg>
  )
}

// Pale identity tints, at least 60 degrees apart for neighbours; never violet.
const HUES = [190, 30, 130, 350, 60, 220, 100, 10]

/** A student's initials on a stable pale tint of their own (identity, not data). */
export function Avatar({ id, name }: { id: string; name: string }) {
  let hash = 0
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const hue = HUES[hash % HUES.length]
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') || '?'
  return (
    <span
      className="avatar"
      style={{ background: `hsl(${hue} 70% 90%)`, color: `hsl(${hue} 55% 24%)` }}
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

/** All four games, cover and name: what Koral plays, for first-run screens. */
export function GameShelf() {
  return (
    <ul className="game-shelf">
      {GAME_TEMPLATE_LIST.map((t) => (
        <li key={t.id}>
          <GameCover template={t.id} className="game-shelf-cover" />
          <span>{t.name}</span>
        </li>
      ))}
    </ul>
  )
}
