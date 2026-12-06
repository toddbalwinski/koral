// Tiny synthesized sound effects (Web Audio), so there are no audio files to load.
// Browsers only allow audio after a tap, so the context is created on the first sound.
// Mute silences the effects and the background music.
import { stepFrequency } from '@/games/music'
import type { MusicTheme } from '@/games/music'

export type SoundName = 'click' | 'correct' | 'wrong' | 'timeup' | 'finish' | 'tick'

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
  if (muted) haltMusic()
  else if (theme) runMusic()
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
  // The last three seconds of a question timer.
  tick: [{ freq: 1050, at: 0, length: 0.05, type: 'square', volume: 0.07 }],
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

function audio(): AudioContext {
  context ??= new AudioContext()
  if (context.state === 'suspended') void context.resume()
  return context
}

function tone(
  ctx: AudioContext,
  freq: number,
  t0: number,
  length: number,
  type: OscillatorType,
  volume: number,
) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(volume, t0)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + length + 0.02)
}

export function playSound(name: SoundName): void {
  if (muted) return
  try {
    const ctx = audio()
    for (const note of SOUNDS[name]) {
      tone(
        ctx,
        note.freq,
        ctx.currentTime + note.at,
        note.length,
        note.type ?? 'sine',
        note.volume ?? 0.18,
      )
    }
  } catch {
    // No audio support: the game still works silently.
  }
}

// Background music: a quiet loop under the effects. Notes are scheduled a little ahead on the audio
// clock, topped up every 100 ms.
const MUSIC_VOLUME = 0.035
let theme: MusicTheme | null = null
let loop: number | null = null
let nextAt = 0
let step = 0

function haltMusic() {
  if (loop !== null) window.clearInterval(loop)
  loop = null
}

function runMusic() {
  haltMusic()
  try {
    const ctx = audio()
    nextAt = ctx.currentTime + 0.1
    const schedule = () => {
      if (!theme) return
      const eighth = 60 / theme.bpm / 2
      // A background tab fires timers late: skip what was missed rather than play it all at once.
      if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05
      while (nextAt < ctx.currentTime + 0.3) {
        const note = theme.steps[step % theme.steps.length]
        if (note !== null) {
          tone(ctx, stepFrequency(theme.root, note), nextAt, eighth * 0.9, theme.wave, MUSIC_VOLUME)
        }
        // A soft bass note at the start of each half bar.
        if (step % 8 === 0) tone(ctx, theme.root / 2, nextAt, eighth * 6, 'sine', MUSIC_VOLUME)
        nextAt += eighth
        step++
      }
    }
    schedule()
    loop = window.setInterval(schedule, 100)
  } catch {
    // No audio support.
  }
}

/**
 * Starts a game's music (it stays silent while muted, and starts if the player unmutes). Returns
 * the stop function: it only stops this tune, so a game torn down late can't stop the next one's.
 */
export function startMusic(tune: MusicTheme): () => void {
  theme = tune
  step = 0
  if (muted) haltMusic()
  else runMusic()
  return () => {
    if (theme !== tune) return
    theme = null
    haltMusic()
  }
}
