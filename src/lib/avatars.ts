import { supabase } from '@/lib/supabase'

// A student's fish in the reef world. The database checks the same lists (student_avatars).
export const SPECIES = ['tang', 'clownfish', 'pufferfish', 'angelfish'] as const
export const PATTERNS = ['plain', 'stripes', 'spots'] as const
export const ACCESSORIES = [
  'sunglasses',
  'bow-tie',
  'top-hat',
  'party-hat',
  'crown',
  'headphones',
] as const

export type Avatar = {
  species: (typeof SPECIES)[number]
  /** Body colour as #rrggbb. */
  colour: string
  pattern: (typeof PATTERNS)[number]
  accessory: (typeof ACCESSORIES)[number] | null
}

const KEYS = ['species', 'colour', 'pattern', 'accessory']

/** True only for a well-formed avatar: known lists, a hex colour, and nothing extra. */
export function validAvatar(a: unknown): a is Avatar {
  if (typeof a !== 'object' || a === null) return false
  const v = a as Record<string, unknown>
  return (
    Object.keys(v).every((k) => KEYS.includes(k)) &&
    SPECIES.includes(v.species as never) &&
    PATTERNS.includes(v.pattern as never) &&
    typeof v.colour === 'string' &&
    /^#[0-9a-f]{6}$/.test(v.colour) &&
    (v.accessory === null || ACCESSORIES.includes(v.accessory as never))
  )
}

export type ClassAvatar = Avatar & { studentId: string; firstName: string }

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
