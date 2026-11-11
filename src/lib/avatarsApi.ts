import { validAvatar } from '@/lib/avatars'
import type { Avatar, ClassAvatar } from '@/lib/avatars'
import { supabase } from '@/lib/supabase'

// Reading and saving fish (the pure parts are in avatars.ts, so game code never loads Supabase).

export async function getMyAvatar(): Promise<Avatar | null> {
  const { data, error } = await supabase.from('student_avatars').select('*').maybeSingle()
  if (error) throw error
  if (!data) return null
  const avatar = {
    species: data.species,
    colour: data.colour,
    pattern: data.pattern,
    accessory: data.accessory,
  }
  return validAvatar(avatar) ? avatar : null
}

export async function saveMyAvatar(a: Avatar): Promise<void> {
  if (!validAvatar(a)) throw new Error('That fish has something odd about it.')
  const { error } = await supabase
    .from('student_avatars')
    .upsert({ ...a, student_id: await myId() })
  if (error) throw error
}

/** The class's fish, with first names only (other students never see surnames). */
export async function listClassAvatars(classId: string): Promise<ClassAvatar[]> {
  const { data, error } = await supabase.rpc('class_avatars', { target_class: classId })
  if (error) throw error
  return data.flatMap((r) => {
    const a = { species: r.species, colour: r.colour, pattern: r.pattern, accessory: r.accessory }
    return validAvatar(a)
      ? [{ ...a, studentId: r.student_id, firstName: r.display_name.split(' ')[0] }]
      : []
  })
}

async function myId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) throw error ?? new Error('Not signed in.')
  return data.user.id
}
