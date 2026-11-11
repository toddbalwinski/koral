import type { AnchorHTMLAttributes, MouseEvent } from 'react'
import { navigate } from '@/app/router'

/** A real link (so it can be opened in a new tab or copied) that navigates in place. */
export function Link({
  to,
  onClick,
  ...props
}: { to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    onClick?.(event)
    // Let the browser handle new-tab and modified clicks.
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return
    }
    event.preventDefault()
    navigate(to)
  }
  return <a href={`${to}${location.search}`} onClick={handleClick} {...props} />
}
