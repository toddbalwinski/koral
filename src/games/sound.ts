// Tiny synthesized sound effects (Web Audio), so there are no audio files to load.
// Browsers only allow audio after a tap, so the context is created on the first sound.

export type SoundName = 'click' | 'correct' | 'wrong' | 'timeup' | 'finish'

const STORAGE_KEY = 'koral:muted'

let muted = false
try {
  muted = localStorage.getItem(STORAGE_KEY) === '1'
} catch {
  // Storage can be blocked (private windows); sound just defaults to on.
}

let context: AudioContext | null = null

export function isMuted(): boolean {
  return muted
}

export function setMuted(value: boolean): void {
  muted = value
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0')
  } catch {
    // Not persisted; fine.
  }
}

type Note = { freq: number; at: number; length: number; type?: OscillatorType; volume?: number }

const SOUNDS: Record<SoundName, Note[]> = {
  click: [{ freq: 520, at: 0, length: 0.06, type: 'triangle', volume: 0.12 }],
  correct: [
    { freq: 660, at: 0, length: 0.12 },
    { freq: 880, at: 0.1, length: 0.18 },
  ],
  wrong: [{ freq: 190, at: 0, length: 0.3, type: 'sawtooth', volume: 0.12 }],
  timeup: [
    { freq: 300, at: 0, length: 0.15, type: 'square', volume: 0.1 },
    { freq: 220, at: 0.16, length: 0.25, type: 'square', volume: 0.1 },
  ],
  finish: [
    { freq: 523, at: 0, length: 0.14 },
    { freq: 659, at: 0.14, length: 0.14 },
    { freq: 784, at: 0.28, length: 0.14 },
    { freq: 1047, at: 0.42, length: 0.3 },
  ],
}

export function playSound(name: SoundName): void {
  if (muted) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    const ctx = context
    const start = ctx.currentTime
    for (const note of SOUNDS[name]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = note.type ?? 'sine'
      osc.frequency.value = note.freq
      const t0 = start + note.at
      gain.gain.setValueAtTime(note.volume ?? 0.18, t0)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.length)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + note.length + 0.02)
    }
  } catch {
    // No audio support: the game still works silently.
  }
}
