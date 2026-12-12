// A tiny router on the browser's history API: enough for a handful of screens to have their
// own URL, so refresh, the back button and shared links work (platform-plan P3). Routes are
// matched where they're used with match().
import { useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

/** The current path, e.g. "/classes/abc/students". Re-renders when it changes. */
export function usePath(): string {
  return useSyncExternalStore(subscribe, () => location.pathname)
}

/** Goes to a path inside the app. The query string (?as=... in tests) is kept. */
export function navigate(path: string, { replace = false }: { replace?: boolean } = {}): void {
  const url = `${path}${location.search}`
  if (path === location.pathname) return
  if (replace) history.replaceState(null, '', url)
  else history.pushState(null, '', url)
  listeners.forEach((listener) => listener())
  window.scrollTo(0, 0)
}

/**
 * The named parts of `path` if it matches `pattern` ("/classes/:classId/students"), else null.
 * Parts are URI-decoded; a part that can't be decoded (a cut-off link) matches nothing.
 */
export function match(pattern: string, path: string): Record<string, string> | null {
  const want = pattern.split('/').filter(Boolean)
  const have = path.split('/').filter(Boolean)
  if (want.length !== have.length) return null
  const params: Record<string, string> = {}
  for (let i = 0; i < want.length; i++) {
    if (want[i].startsWith(':')) {
      try {
        params[want[i].slice(1)] = decodeURIComponent(have[i])
      } catch {
        return null
      }
    } else if (want[i] !== have[i]) return null
  }
  return params
}

const AFTER_SIGN_IN = 'koral:after-sign-in'

/** Remembers where a signed-out visitor was going, so sign-in can bring them back. */
export function rememberPathForSignIn(): void {
  try {
    if (location.pathname !== '/' && location.pathname !== '/sign-in') {
      sessionStorage.setItem(AFTER_SIGN_IN, location.pathname)
    }
  } catch {
    // Storage can be blocked; they land on the home screen instead.
  }
}

/** The path remembered before sign-in, once. */
export function takePathAfterSignIn(): string | null {
  try {
    const path = sessionStorage.getItem(AFTER_SIGN_IN)
    sessionStorage.removeItem(AFTER_SIGN_IN)
    return path
  } catch {
    return null
  }
}
