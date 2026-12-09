import { describe, expect, it } from 'vitest'
import {
  clearLine,
  SHIP_GAP,
  holdBack,
  answerBoost,
  CRUISE,
  GUST,
  LAP,
  lapsDone,
  marksPassed,
  playerPlace,
  pointAt,
  rivalLine,
  RIVALS,
  rivalSpeed,
  ROCK,
} from '@/games/boat-race/race'

describe('boat race course', () => {
  it('is one closed loop, smooth all the way round', () => {
    for (let s = 0; s < LAP; s += 2) {
      const a = pointAt(s)
      const b = pointAt(s + 2)
      expect(Math.hypot(b.x - a.x, b.y - a.y), `at ${s}`).toBeLessThan(2.01)
    }
    expect(pointAt(LAP)).toMatchObject({ x: pointAt(0).x, y: pointAt(0).y })
    expect(pointAt(0).heading).toBe(0)
    expect(pointAt(LAP / 2).heading).toBeCloseTo(Math.PI)
  })

  it('puts the outer line outside the inner one', () => {
    const centre = { x: 400, y: 276 }
    for (let s = 0; s < LAP; s += 50) {
      const inner = pointAt(s, -24)
      const outer = pointAt(s, 24)
      expect(Math.hypot(outer.x - centre.x, outer.y - centre.y)).toBeGreaterThan(
        Math.hypot(inner.x - centre.x, inner.y - centre.y),
      )
    }
  })

  it('counts laps and the marks passed on each line', () => {
    expect(lapsDone(LAP * 2 + 5)).toBe(2)
    expect(marksPassed(0, 200, 1)).toEqual([{ lap: 0, mark: 0, kind: 'gust' }])
    expect(marksPassed(0, 200, 0)).toEqual([{ lap: 0, mark: 0, kind: 'rock' }])
    expect(marksPassed(LAP + 100, LAP + 600, 0).map((m) => m.kind)).toEqual(['rock', 'gust'])
    expect(marksPassed(200, 300, 0)).toEqual([])
  })
})

describe('boat race pace', () => {
  /**
   * Simulates `seconds` of racing: the player answers every 8 s, right on `rightOf10` answers in each
   * ten, and always takes the gust (`steers`) or always hits the rock.
   */
  function race(rightOf10: number, steers: boolean, seconds = 90) {
    let player = 0
    const rivals = Array.from({ length: RIVALS }, () => 0)
    let until = 0
    let factor = 1
    const boost = (ms: number, b: { factor: number; ms: number }) => {
      until = ms + b.ms
      factor = b.factor
    }
    for (let ms = 0; ms < seconds * 1000; ms += 100) {
      const answer = ms / 8000
      if (Number.isInteger(answer) && answer > 0 && (answer - 1) % 10 < rightOf10)
        boost(ms, answerBoost(false))
      const before = player
      player += (CRUISE * (ms < until ? factor : 1)) / 10
      if (marksPassed(before, player, 0).length) boost(ms, steers ? GUST : ROCK)
      rivals.forEach((s, i) => (rivals[i] = s + rivalSpeed(i, s, player) / 10))
    }
    return playerPlace(player, rivals)
  }

  it('lets a perfect, well-steered game win and puts a poor one last', () => {
    expect(race(10, true)).toBe(0)
    expect(race(0, false)).toBe(3)
    expect(race(7, true)).toBeLessThan(race(3, false))
    expect(race(10, false)).toBeLessThanOrEqual(1)
  })

  it('boosts longer on a Big question, and rocks slow you down', () => {
    expect(answerBoost(true).ms).toBeGreaterThan(answerBoost(false).ms)
    expect(ROCK.factor).toBeLessThan(1)
    expect(GUST.factor).toBeGreaterThan(1)
  })

  it('keeps rivals close with a rubber band, and the player wins ties', () => {
    expect(rivalSpeed(0, 1000, 0)).toBeLessThan(rivalSpeed(0, 0, 0))
    expect(rivalSpeed(0, 0, 1000)).toBeGreaterThan(rivalSpeed(0, 0, 0))
    expect(playerPlace(500, [500, 400, 600])).toBe(1)
    const lines = [0, 1, 2].map((r) => [0, 1, 2, 3].map((m) => rivalLine(r, m)).join())
    expect(new Set(lines).size).toBe(3)
  })
})

describe('clearLine', () => {
  it('keeps the wanted line when it is free', () => {
    expect(clearLine(0, 100, [{ s: 100, line: 1 }])).toBe(0)
  })
  it('takes the other line when a ship is alongside on the wanted one', () => {
    expect(clearLine(0, 100, [{ s: 140, line: 0 }])).toBe(1)
  })
  it('keeps the wanted line when both are taken', () => {
    expect(
      clearLine(0, 100, [
        { s: 90, line: 0 },
        { s: 120, line: 1 },
      ]),
    ).toBe(0)
  })
})

describe('holdBack', () => {
  it('lets a rival move freely when its line ahead is clear', () => {
    expect(
      holdBack(100, 110, 0, [
        { s: 300, line: 0 },
        { s: 120, line: 1 },
      ]),
    ).toBe(110)
  })
  it('stops a rival SHIP_GAP behind a ship ahead on its line', () => {
    expect(holdBack(100, 130, 0, [{ s: 180, line: 0 }])).toBe(180 - SHIP_GAP)
  })
  it('never moves a rival backwards', () => {
    expect(holdBack(100, 110, 0, [{ s: 120, line: 0 }])).toBe(100)
  })
})
