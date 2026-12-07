import { describe, expect, it } from 'vitest'
import { COMPUTER_BOATS, computerGain, playerGain, playerPlace } from '@/games/boat-race/race'

/** Plays a whole race where the player answers right on the questions in `rights`. */
function race(questions: number, rights: (index: number) => boolean) {
  let player = 0
  const computer = Array.from({ length: COMPUTER_BOATS }, () => 0)
  for (let q = 0; q < questions; q++) {
    player += playerGain(rights(q), questions)
    computer.forEach((_, i) => (computer[i] += computerGain(i, q, questions)))
  }
  return playerPlace(player, computer)
}

describe('boat race pacing', () => {
  it('a perfect game always wins, for any game length', () => {
    for (let n = 3; n <= 30; n++)
      expect(
        race(n, () => true),
        `${n} questions`,
      ).toBe(0)
  })

  it('answering everything wrong always finishes last', () => {
    for (let n = 3; n <= 30; n++)
      expect(
        race(n, () => false),
        `${n} questions`,
      ).toBe(COMPUTER_BOATS)
  })

  it('placing improves as more answers are right', () => {
    const places = [0, 0.25, 0.5, 0.75, 1].map((share) =>
      race(20, (q) => q < Math.round(share * 20)),
    )
    for (let i = 1; i < places.length; i++) expect(places[i]).toBeLessThanOrEqual(places[i - 1])
  })

  it('wins ties, and never gives a boat more than a full track', () => {
    expect(playerPlace(0.5, [0.5, 0.4, 0.3])).toBe(0)
    for (let n = 1; n <= 30; n++) {
      for (let q = 0; q < n; q++) expect(computerGain(2, q, n) * n).toBeLessThan(1)
    }
  })

  it('pushes the rivals harder while the player is on a streak, capped at three', () => {
    const calm = computerGain(0, 2, 10)
    expect(computerGain(0, 2, 10, 2)).toBeCloseTo(calm + 0.008)
    expect(computerGain(0, 2, 10, 9)).toBeCloseTo(computerGain(0, 2, 10, 3))
  })
})
