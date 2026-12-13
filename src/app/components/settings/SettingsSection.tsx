import { useId } from 'react'
import type { ReactNode } from 'react'

/** One group on a settings page: what it is on the left, its controls on the right. */
export function SettingsSection({
  title,
  note,
  danger = false,
  children,
}: {
  title: string
  note?: string
  danger?: boolean
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      className={danger ? 'settings-section settings-section--danger' : 'settings-section'}
      aria-labelledby={id}
    >
      <div className="settings-about">
        <h2 className="section-title" id={id}>
          {title}
        </h2>
        {note && <p className="muted">{note}</p>}
      </div>
      <div className="settings-controls">{children}</div>
    </section>
  )
}
