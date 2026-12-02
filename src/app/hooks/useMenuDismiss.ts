import { useEffect } from 'react'
import type { MouseEvent } from 'react'

/** Row menus are native <details className="menu">: close an open one on an outside click or Escape. */
export function useMenuDismiss(): void {
  useEffect(() => {
    function close(event: Event) {
      const inside = event.target instanceof Node ? event.target : null
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      document.querySelectorAll('details.menu[open]').forEach((menu) => {
        if (event instanceof KeyboardEvent || !menu.contains(inside)) menu.removeAttribute('open')
      })
    }
    document.addEventListener('click', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', close)
    }
  }, [])
}

/** Closes the menu a menu item sits in. */
export function closeMenu(e: MouseEvent<HTMLElement>): void {
  e.currentTarget.closest('details')?.removeAttribute('open')
}
