import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import type { Database } from '@/lib/database.types'
import { viewAsFetch, viewingAs } from '@/lib/viewAs'
import type { ViewAs } from '@/lib/viewAs'

// Single shared browser client. Uses the anon key only; never put service-role
// or third-party API keys (e.g. Kimi/Moonshot) in client code.
// PKCE: after the Google redirect, the client exchanges the `?code=` param for
// a session automatically (detectSessionInUrl defaults to true).
export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { flowType: 'pkce' },
  // Adds the "view as" header when an admin is looking at someone's account.
  global: { fetch: viewAsFetch(viewingAs()) },
})

/**
 * Calls a function as someone else (an admin viewing their account), or as yourself with `null`,
 * whoever this tab is viewing. Everything else goes through `supabase`.
 */
export async function rpcAs(
  person: ViewAs | null,
  name: keyof Database['public']['Functions'],
  args: Record<string, unknown> = {},
): Promise<unknown> {
  const { data } = await supabase.auth.getSession()
  const response = await viewAsFetch(person)(`${env.supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: env.supabaseAnonKey,
      Authorization: `Bearer ${data.session?.access_token ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  })
  if (!response.ok) throw new Error(`${name} failed (${response.status}).`)
  return response.json()
}
