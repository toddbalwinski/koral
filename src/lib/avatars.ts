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

/** Body colours to pick from. */
export const SWATCHES = [
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Purple', hex: '#8b5cf6' }, // taste-skill-ignore: a fish colour students pick
  { name: 'Teal', hex: '#14b8a6' },
  { name: 'Red', hex: '#ef4444' },
] as const

/** A stable string for an avatar (one cached texture per look). */
export const avatarKey = (a: Avatar) =>
  [a.species, a.colour.slice(1), a.pattern, a.accessory ?? 'none'].join('-')

/** The look used before a student has made a fish. */
export const DEFAULT_AVATAR: Avatar = {
  species: 'tang',
  colour: '#f97316',
  pattern: 'plain',
  accessory: null,
}

/** A random look, for a student's first visit. */
export function randomAvatar(rand: () => number = Math.random): Avatar {
  const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)]
  return {
    species: pick(SPECIES),
    colour: pick(SWATCHES).hex,
    pattern: pick(PATTERNS),
    accessory: rand() < 0.4 ? null : pick(ACCESSORIES),
  }
}

export type ClassAvatar = Avatar & { studentId: string; firstName: string }
