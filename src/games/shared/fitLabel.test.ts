import { describe, expect, it } from 'vitest'
import { bestLayout, scaleToFit, wrapWidths } from '@/games/shared/fitLabel'

describe('fitting answer labels', () => {
  const fish = [{ width: 120, height: 58 }]

  it('keeps a short answer at full size on one line', () => {
    expect(scaleToFit({ width: 60, height: 38 }, fish)).toBe(1)
    expect(bestLayout([{ width: 60, height: 38 }], fish)).toEqual({ index: 0, scale: 1 })
  })

  it('wraps a long answer onto two lines when that shows it bigger than one squeezed line', () => {
    // "(7 × 10) + (7 × 8)" at 32px: about 270 px on one line, about 140 x 76 on two.
    const oneLine = { width: 270, height: 38 }
    const twoLines = { width: 140, height: 76 }
    const { index, scale } = bestLayout([oneLine, twoLines], [{ width: 120, height: 80 }])
    expect(index).toBe(1)
    expect(scale).toBeCloseTo(120 / 140)
    expect(scaleToFit(oneLine, [{ width: 120, height: 80 }])).toBeCloseTo(120 / 270)
  })

  it('stays on one line when the target is too short for two', () => {
    const { index } = bestLayout(
      [
        { width: 200, height: 38 },
        { width: 104, height: 76 },
      ],
      [{ width: 120, height: 40 }],
    )
    expect(index).toBe(0)
  })

  it("uses whichever of a round target's boxes fits best", () => {
    // A pearl: wide but short through the middle, narrower but taller.
    const pearl = [
      { width: 82, height: 30 },
      { width: 66, height: 52 },
    ]
    expect(scaleToFit({ width: 66, height: 52 }, pearl)).toBe(1)
    expect(scaleToFit({ width: 82, height: 30 }, pearl)).toBe(1)
  })

  it('prefers fewer lines on a tie, and splits into roughly even lines', () => {
    expect(
      bestLayout(
        [
          { width: 50, height: 30 },
          { width: 30, height: 50 },
        ],
        [{ width: 100, height: 100 }],
      ).index,
    ).toBe(0)
    expect(wrapWidths(300, 3)).toEqual([165, 110])
  })
})
