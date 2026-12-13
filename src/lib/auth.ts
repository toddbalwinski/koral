import { supabase } from '@/lib/supabase'
import { forgetViewAs } from '@/lib/viewAs'

// Redirects the browser to Google. Supabase sends the user back to `redirectTo`,
// which must be listed under Authentication → URL Configuration in the dashboard.
export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  forgetViewAs()
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
