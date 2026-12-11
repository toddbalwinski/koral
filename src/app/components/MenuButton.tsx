import type { ReactNode } from 'react'
import { closeMenu } from '@/app/hooks/useMenuDismiss'

/** An item in a `<details className="menu">` list: closes the menu, then acts. */
export function MenuButton({
  onPick,
  className,
  disabled,
  children,
}: {
  onPick: () => void
  className?: string
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={className}
      disabled={disabled}
      onClick={(e) => {
        closeMenu(e)
        onPick()
      }}
    >
      {children}
    </button>
  )
}
