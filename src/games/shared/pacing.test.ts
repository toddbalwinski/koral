import { describe, expect, it } from 'vitest'
import { GO_MS, choiceForKey, readingMs } from '@/games/shared/pacing'

// context/game-design.md §3.
const question = (prompt: string, choices: string[]) => ({ id: 'q', prompt, choices })

describe('readingMs', () => {
  it('is 1.8 s plus 12 ms per character of the prompt and choices', () => {
    // 10 + 2 + 2 = 14 characters.
    expect(readingMs(question('What is 6?', ['ab', 'cd']))).toBe(1800 + 14 * 12)
  })
  it('never waits more than 4.5 s', () => {
    expect(readingMs(question('x'.repeat(500), ['a', 'b']))).toBe(4500)
  })
  it('shows "Go!" for 600 ms', () => {
    expect(GO_MS).toBe(600)
  })
})

describe('choiceForKey', () => {
  it('maps 1-4 on the top row and the number pad to choice positions', () => {
    expect(['Digit1', 'Digit2', 'Digit3', 'Digit4'].map((k) => choiceForKey(k, 4))).toEqual([
      0, 1, 2, 3,
    ])
    expect(choiceForKey('Numpad3', 4)).toBe(2)
  })
  it('ignores numbers past the choice count and other keys', () => {
    expect(choiceForKey('Digit3', 2)).toBeNull()
    expect(choiceForKey('Digit5', 4)).toBeNull()
    expect(choiceForKey('Digit0', 4)).toBeNull()
    expect(choiceForKey('KeyA', 4)).toBeNull()
    expect(choiceForKey('Space', 4)).toBeNull()
  })
})
