import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { useAsync } from '@/app/hooks/useAsync'
import { getClassReef } from '@/lib/classes'
import { REEF_ITEMS, nextReefItem } from '@/lib/reef'

// The 12 reef items, drawn flat in the sea palette, in unlock order. Each is drawn in place on a
// 400 x 200 scene; a locked item isn't drawn, except the next one as a pale silhouette.
const DRAWINGS: ReactElement[] = [
  // Seagrass
  <g key="seagrass">
    <path d="M30 172 Q24 140 34 112" />
    <path d="M40 172 Q44 136 36 104" />
    <path d="M50 172 Q58 146 52 120" />
  </g>,
  // Brain coral
  <g key="brain">
    <ellipse cx="96" cy="164" rx="26" ry="16" />
    <path d="M78 162 Q86 154 94 162 T110 162" fill="none" strokeWidth="2" />
  </g>,
  // Clownfish
  <g key="clownfish">
    <path d="M150 92 L138 84 L138 100 Z" />
    <ellipse cx="164" cy="92" rx="18" ry="10" />
    <rect x="160" y="82" width="4" height="20" className="reef-stripe" />
  </g>,
  // Starfish
  <path
    key="starfish"
    d="M214 168 L218 158 L228 158 L220 152 L223 142 L214 148 L205 142 L208 152 L200 158 L210 158 Z"
  />,
  // Staghorn coral
  <g key="staghorn">
    <path
      d="M262 174 L262 140 M262 156 L250 140 M262 150 L276 132 M276 132 L276 120 M250 140 L246 126"
      fill="none"
      strokeWidth="6"
      strokeLinecap="round"
    />
  </g>,
  // Blue tang
  <g key="tang">
    <path d="M300 60 L312 52 L312 68 Z" />
    <ellipse cx="290" cy="60" rx="16" ry="10" />
  </g>,
  // Kelp
  <path
    key="kelp"
    d="M354 176 Q340 140 356 110 Q370 80 352 44"
    fill="none"
    strokeWidth="7"
    strokeLinecap="round"
  />,
  // Sea fan
  <path key="seafan" d="M138 174 L118 128 Q138 112 158 128 Z" />,
  // Seahorse
  <path
    key="seahorse"
    d="M330 120 Q318 116 320 104 Q322 94 332 96 Q340 98 336 110 Q334 124 338 136 Q340 146 330 148 Q324 144 330 140"
    fill="none"
    strokeWidth="6"
    strokeLinecap="round"
  />,
  // School of minnows
  <g key="minnows">
    <ellipse cx="60" cy="50" rx="7" ry="3" />
    <ellipse cx="76" cy="44" rx="7" ry="3" />
    <ellipse cx="74" cy="58" rx="7" ry="3" />
    <ellipse cx="90" cy="52" rx="7" ry="3" />
  </g>,
  // Octopus
  <g key="octopus">
    <ellipse cx="226" cy="74" rx="16" ry="14" />
    <path
      d="M214 84 Q208 100 214 108 M222 86 Q220 104 226 110 M232 86 Q236 104 240 106 M238 82 Q248 96 250 102"
      fill="none"
      strokeWidth="4"
      strokeLinecap="round"
    />
  </g>,
  // Sea turtle
  <g key="turtle">
    <ellipse cx="128" cy="48" rx="20" ry="13" />
    <circle cx="152" cy="46" r="6" />
    <ellipse cx="118" cy="62" rx="7" ry="4" />
    <ellipse cx="138" cy="62" rx="7" ry="4" />
  </g>,
]

const COLORS = [
  '#3f9d5d',
  '#ff8fa3',
  '#ff7f45',
  '#ffb347',
  '#ff7f6e',
  '#2f7fd1',
  '#2e8b57',
  '#e8604f',
  '#f2c14e',
  '#cfe8f0',
  '#e5566f',
  '#4caf6e',
]

/** The class reef with its unlocked items and the next item's silhouette. */
export function ClassReefScene({ unlocked }: { unlocked: number }) {
  return (
    <svg
      className="reef-scene"
      viewBox="0 0 400 200"
      role="img"
      aria-label={`Reef with ${unlocked} of 12 items: ${REEF_ITEMS.slice(0, unlocked).join(', ') || 'none yet'}`}
    >
      <rect width="400" height="200" fill="#0b4f8a" />
      <path d="M0 172 Q100 160 200 170 T400 166 V200 H0 Z" fill="#f2d7a6" />
      {DRAWINGS.map((drawing, i) =>
        i < unlocked ? (
          <g key={i} fill={COLORS[i]} stroke={COLORS[i]}>
            {drawing}
          </g>
        ) : i === unlocked ? (
          <g key={i} className="reef-next" fill="#ffffff" stroke="#ffffff" opacity="0.25">
            {drawing}
          </g>
        ) : null,
      )}
    </svg>
  )
}

/** The reef panel for a class page: the picture, how many items, and what grows it next. */
export function ClassReef({
  classId,
  className,
  audience,
  refreshKey = 0,
}: {
  classId: string
  className: string
  audience: 'student' | 'teacher'
  /** Change it (e.g. the number of plays) to reload the reef after new stars. */
  refreshKey?: number
}) {
  const reef = useAsync(() => getClassReef(classId), [classId, refreshKey])
  const section = useRef<HTMLElement>(null)
  const [full, setFull] = useState(false)
  useEffect(() => {
    const update = () => setFull(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  if (!reef.data) return null
  const { unlocked, average } = reef.data
  const next = nextReefItem(unlocked)
  return (
    <section className="reef" aria-label={`${className}'s reef`} ref={section}>
      <ClassReefScene unlocked={unlocked} />
      <div className="reef-text">
        <p className="reef-title">
          {className}'s reef <span className="muted num">{unlocked} of 12</span>
        </p>
        <p className="muted">
          {next
            ? `Next: ${next.name.toLowerCase()} when the class averages ${next.at} ${next.at === 1 ? 'star' : 'stars'} per student (now ${average}).`
            : 'The reef is complete. Every creature has arrived!'}{' '}
          {audience === 'student'
            ? 'Everyone’s stars help it grow.'
            : 'Grows from each student’s best stars; it never shrinks.'}
        </p>
        {audience === 'teacher' && document.fullscreenEnabled && (
          // For showing the class on a projector. Esc (or the browser's own control) exits.
          <button
            type="button"
            className="button button--secondary button--small reef-fullscreen"
            onClick={() =>
              full ? void document.exitFullscreen() : void section.current?.requestFullscreen()
            }
          >
            {full ? 'Exit full screen' : 'Full screen'}
          </button>
        )}
      </div>
    </section>
  )
}
