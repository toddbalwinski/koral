// Sends errors from classrooms to the client_errors table (platform-plan P5), so a failure is
// visible without a teacher reporting it. Best effort: never throws, sends each distinct
// message once, and stops after MAX_REPORTS per page load so a loop can't flood the table.
import { errorMessage } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import { viewingAs } from '@/lib/viewAs'

const MAX_REPORTS = 20
const sent = new Set<string>()

/** Reports an error, prefixed with where it happened ("Load failed", "Save failed"). */
export function reportError(error: unknown, where?: string): void {
  // Viewing a student is read-only, so the report would only fail too.
  if (viewingAs()) return
  try {
    // Browser error events often carry a plain string; keep it rather than a generic message.
    const text = typeof error === 'string' ? error : errorMessage(error)
    const message = `${where ? `${where}: ` : ''}${text}`.slice(0, 1000)
    if (sent.has(message) || sent.size >= MAX_REPORTS) return
    sent.add(message)
    void supabase
      .from('client_errors')
      .insert({
        message,
        stack: error instanceof Error ? (error.stack?.slice(0, 4000) ?? null) : null,
        url: globalThis.location ? `${location.pathname}${location.search}`.slice(0, 500) : null,
        user_agent: globalThis.navigator?.userAgent.slice(0, 300) ?? null,
      })
      .then(
        () => {},
        () => {},
      )
  } catch {
    // Reporting must never break the app.
  }
}

/** Reports errors nothing else caught. Call once at startup. */
export function installErrorReporting(): void {
  window.addEventListener('error', (event) =>
    reportError(event.error ?? event.message, 'Unhandled error'),
  )
  window.addEventListener('unhandledrejection', (event) =>
    reportError(event.reason, 'Unhandled rejection'),
  )
}
