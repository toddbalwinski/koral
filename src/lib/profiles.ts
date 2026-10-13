import type { Tables } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import type { UserRole } from '@/lib/types'

export type Profile = Tables<'profiles'>

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

/** Sets the signed-in user's role. The database only allows this once. */
export async function setMyRole(role: UserRole): Promise<Profile> {
  const { data, error } = await supabase.rpc('set_my_role', { new_role: role })
  if (error) throw error
  return data
}
