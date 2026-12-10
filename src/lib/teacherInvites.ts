import type { Tables } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'

export type TeacherInvite = Pick<Tables<'teacher_invites'>, 'code' | 'expires_at'>

/** Makes a new invite code (teachers only; at most 10 open at once). */
export async function createTeacherInvite(): Promise<string> {
  const { data, error } = await supabase.rpc('create_teacher_invite')
  if (error) throw error
  return data
}

/** The signed-in teacher's invites that are still open (unused and unexpired), soonest to expire first. */
export async function listOpenInvites(): Promise<TeacherInvite[]> {
  const { data, error } = await supabase
    .from('teacher_invites')
    .select('code, expires_at')
    .is('used_by', null)
    .gt('expires_at', new Date().toISOString())
    .order('expires_at')
  if (error) throw error
  return data
}

/** "Expires Dec 24" for an invite's expiry. */
export function inviteExpiry(expiresAt: string, locale?: string): string {
  const day = new Date(expiresAt).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
  return `Expires ${day}`
}
