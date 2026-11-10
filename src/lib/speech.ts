// Read-aloud for questions (backlog #26): the browser's own speech synthesis, so nothing is
// sent anywhere and it works offline where the device has voices. Grades 3-5 include early
// and struggling readers; hearing the question lets them show what they know.
import { BLANK } from '@/lib/questionSet'

const PREFERENCE = 'koral:read-aloud'

export function canReadAloud(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

/** Whether the student turned read-aloud on (remembered on this device). */
export function readAloudOn(): boolean {
  try {
    return localStorage.getItem(PREFERENCE) === 'on'
  } catch {
    return false
  }
}

export function setReadAloud(on: boolean): void {
  try {
    localStorage.setItem(PREFERENCE, on ? 'on' : 'off')
  } catch {
    // Storage can be blocked; the toggle still works for this game.
  }
  if (!on) stopSpeaking()
}

/** What is read for a question: the prompt ("blank" for ___), then each choice with its number. */
export function questionSpeech(prompt: string, choices: readonly string[]): string {
  const spoken = prompt.split(BLANK).join(' blank ').replace(/\s+/g, ' ').trim()
  return [spoken, ...choices.map((c, i) => `${i + 1}: ${c}.`)].join(' ')
}

/** Reads text aloud, replacing anything still being read. */
export function speak(text: string): void {
  if (!canReadAloud()) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.rate = 0.9 // a little slower for young readers
  window.speechSynthesis.speak(utterance)
}

export function stopSpeaking(): void {
  if (canReadAloud()) window.speechSynthesis.cancel()
}
