import type { ReactNode } from 'react'

// Deep sea colours white text reads on (4.5:1 or better). A student's classes take them in the
// order they joined, so two classes side by side never share one.
const COLOURS = ['#0b4f8a', '#b4443a', '#1c6b52', '#6a3f94', '#8a5200', '#0d6570'] as const

/** The coloured strip that marks a class everywhere a student sees it. */
export function ClassBanner({
  index,
  className,
  children,
}: {
  /** The class's place among the student's classes. */
  index: number
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={className ? `class-banner ${className}` : 'class-banner'}
      style={{ background: COLOURS[Math.max(0, index) % COLOURS.length] }}
    >
      <svg className="class-banner-art" viewBox="0 0 160 80" aria-hidden="true">
        <circle cx="128" cy="18" r="7" />
        <circle cx="143" cy="32" r="4" />
        <circle cx="120" cy="36" r="3" />
        <path d="M100 80 Q94 62 104 48 M112 80 Q118 60 110 42 M124 80 Q120 66 128 54 M138 80 Q144 66 138 50" />
      </svg>
      {children}
    </div>
  )
}
