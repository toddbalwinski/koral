import { createClient } from '@supabase/supabase-js'
import { env } from '@/lib/env'
import type { Database } from '@/lib/database.types'

// Single shared browser client. Uses the anon key only; never put service-role
// or third-party API keys (e.g. Kimi/Moonshot) in client code.
// PKCE: after the Google redirect, the client exchanges the `?code=` param for
// a session automatically (detectSessionInUrl defaults to true).
export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: { flowType: 'pkce' },
})
