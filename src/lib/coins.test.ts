import { describe, expect, it } from 'vitest'
import { COINS_PER_NEW_RIGHT, COINS_PER_STAR_LEVEL, maxCoins, playCoins } from '@/lib/coins'

// context/game-design.md §6 (worked examples in §6.3). finish_play() is the authority.
describe('playCoins', () => {
  it('pays 10 per question right for the first time and 5 per new star level', () => {
    expect([COINS_PER_NEW_RIGHT, COINS_PER_STAR_LEVEL]).toEqual([10, 5])
  })

  it('follows the worked example for a 10-question game', () => {
    const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i + 1}`)
    let alreadyRight = new Set<string>()
    let best = 0
    const play = (right: string[], stars: number, practice = false) => {
      const result = playCoins({
        rightIds: right,
        alreadyRightIds: alreadyRight,
        stars,
        previousBestStars: best,
        practice,
      })
      if (!practice) {
        alreadyRight = new Set([...alreadyRight, ...right])
        best = Math.max(best, stars)
      }
      return result.coins
    }
    expect(play(ids(7), 1)).toBe(75) // 1st play
    expect(play(ids(7), 1)).toBe(0) // same 7 right
    expect(play(['q8', 'q9', 'q10'], 0, true)).toBe(0) // practice
    expect(play(ids(9), 2)).toBe(25) // fixes 2
    expect(play(ids(10), 3)).toBe(15) // perfect
    expect(play(ids(10), 3)).toBe(0) // perfect again
    expect(maxCoins(10)).toBe(115)
  })

  it('pays every level on a jump straight to 3 stars', () => {
    const r = playCoins({
      rightIds: ['a', 'b'],
      alreadyRightIds: [],
      stars: 3,
      previousBestStars: 0,
    })
    expect(r).toEqual({ newRight: 2, newStarLevels: 3, coins: 35 })
  })

  it('counts a question once even when it is right in several endless rounds', () => {
    const r = playCoins({
      rightIds: ['a', 'a', 'b', 'a'],
      alreadyRightIds: ['b'],
      stars: 2,
      previousBestStars: 0,
    })
    expect(r).toEqual({ newRight: 1, newStarLevels: 2, coins: 20 })
  })

  it('pays nothing for a lower star level or for practice', () => {
    expect(
      playCoins({ rightIds: [], alreadyRightIds: [], stars: 1, previousBestStars: 2 }).coins,
    ).toBe(0)
    expect(
      playCoins({
        rightIds: ['a'],
        alreadyRightIds: [],
        stars: 3,
        previousBestStars: 0,
        practice: true,
      }),
    ).toEqual({ newRight: 0, newStarLevels: 0, coins: 0 })
  })
})
