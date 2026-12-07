// Background music: each game gets its own short, calm loop, built from its scene key so the tune
// is the same every visit. Pure data; sound.ts plays it.

export type MusicTheme = {
  /** Eighth notes per minute is twice this. */
  bpm: number
  /** Frequency of scale step 0, in Hz. */
  root: number
  wave: 'sine' | 'triangle'
  /** One bar loop of eighth notes: a pentatonic scale step, or null for a rest. */
  steps: (number | null)[]
}

const PENTATONIC = [0, 2, 4, 7, 9]
const ROOTS = [261.63, 293.66, 349.23, 392] // C4, D4, F4, G4
const STEPS = 16

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** The tune for a game. A melody walks the pentatonic scale in small steps, with rests. */
export function musicTheme(id: string): MusicTheme {
  let seed = hash(id) || 1
  const next = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % n
  }
  const bpm = 84 + next(5) * 6
  const root = ROOTS[next(ROOTS.length)]
  const wave = next(2) === 0 ? 'sine' : 'triangle'
  const steps: (number | null)[] = []
  let at = next(5)
  for (let i = 0; i < STEPS; i++) {
    // Every beat start sounds; off-beats rest a third of the time.
    if (i % 2 === 1 && next(3) === 0) {
      steps.push(null)
      continue
    }
    at = Math.min(Math.max(at + next(5) - 2, 0), 7)
    steps.push(at)
  }
  return { bpm, root, wave, steps }
}

/** Frequency of a scale step (0-7, two octaves of the pentatonic scale) above the root. */
export function stepFrequency(root: number, step: number): number {
  const semitones = PENTATONIC[step % 5] + 12 * Math.floor(step / 5)
  return root * 2 ** (semitones / 12)
}
