import type { Tables } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/lib/types'

export type Profile = Tables<'profiles'>

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

/** Said when an invite code is wrong, used or expired. */
export const BAD_INVITE = "That code didn't work. Ask the teacher who invited you for a new one."

/**
 * Sets the signed-in user's role. The database only allows this once. A teacher needs an invite code
 * from another teacher; a wrong one comes back as no profile (not an error) so the server can count tries.
 */
export async function setMyRole(role: UserRole, inviteCode?: string): Promise<Profile> {
  const { data, error } = await supabase.rpc(
    'set_my_role',
    role === 'teacher' ? { new_role: role, invite_code: inviteCode ?? '' } : { new_role: role },
  )
  if (error) throw error
  if (!data?.id) throw new Error(BAD_INVITE)
  return data
}

/** Changes the signed-in student's own name (not allowed once the teacher has set it). */
export async function setMyName(userId: string, name: string): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({ display_name: name })
    .eq('id', userId)
    .select()
    .single()
  if (error) throw error
  return data
}

/** Deletes the signed-in user's account and everything that belongs to it. */
export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw error
}

/** Remembers on the account that this walkthrough was shown, so it never opens by itself again. */
export async function saveTourSeen(tour: string): Promise<void> {
  const { error } = await supabase.rpc('mark_tour_seen', { tour })
  if (error) throw error
}

/**
 * Whether the signed-in account is one of Koral's admins. Only decides whether to show the link:
 * the server checks every admin call itself, so a failure here just means no link.
 */
export async function isAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_admin')
  return !error && data === true
}
