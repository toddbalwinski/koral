// An admin viewing the app as a teacher or student. The person is kept per tab; every API request
// then carries x-koral-view-as, which the server honours only for admins (api_pre_request in the
// admin migration). Starting and stopping reload the page, so nothing loaded for one account is
// ever shown for the other. No imports: the Supabase client reads this while it is being made.

export type ViewAs = { id: string; role: 'teacher' | 'student'; name: string }

const KEY = 'koral:view-as'
export const VIEW_AS_HEADER = 'x-koral-view-as'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

export function parseViewAs(raw: string | null): ViewAs | null {
  try {
    const v = JSON.parse(raw ?? 'null') as Partial<ViewAs> | null
    if (!v || typeof v.id !== 'string' || !UUID.test(v.id)) return null
    if (v.role !== 'teacher' && v.role !== 'student') return null
    return { id: v.id, role: v.role, name: typeof v.name === 'string' ? v.name : '' }
  } catch {
    return null
  }
}

function read(): ViewAs | null {
  try {
    return parseViewAs(sessionStorage.getItem(KEY))
  } catch {
    return null
  }
}

// Read once: the page reloads whenever it changes.
const current = read()

/** Who this tab is being viewed as, or null when it's your own account. */
export function viewingAs(): ViewAs | null {
  return current
}

/** Opens the app as this person (a full page load). */
export function openViewAs(person: ViewAs): void {
  sessionStorage.setItem(KEY, JSON.stringify(person))
  location.assign(`/${location.search}`)
}

/** Back to your own account, on the admin page. */
export function stopViewAs(): void {
  forgetViewAs()
  location.assign(`/admin${location.search}`)
}

/** Drops the view without reloading (on sign-out). */
export function forgetViewAs(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Storage blocked: nothing was kept.
  }
}

/** `fetch` for the Supabase client: adds the header to database requests only (not sign-in or files). */
export function viewAsFetch(
  person: ViewAs | null,
  base: typeof fetch = (input, init) => fetch(input, init),
): typeof fetch {
  if (!person) return base
  return (input, init) => {
    const url = input instanceof Request ? input.url : String(input)
    if (!url.includes('/rest/v1/')) return base(input, init)
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : {}))
    headers.set(VIEW_AS_HEADER, person.id)
    return base(input, { ...init, headers })
  }
}
