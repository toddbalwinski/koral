// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ReefScene } from '@/app/components/ReefScene'
import SPRITES from '@/app/components/reef/sprites.json'
import { REEF_CATALOG, pictureToWorld, worldToPicture } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'
import { PLOTS } from '@/lib/reefWorld'

afterEach(cleanup)

const PICTURES = Object.keys(import.meta.glob('/public/reef/picture/*')).map((path) =>
  path.split('/').at(-1),
)

const thing = (over: Partial<ReefPlacement>) =>
  ({
    id: 'a',
    itemId: 'clownfish',
    x: 3000,
    y: 1500,
    level: 1,
    plotId: null,
    ...over,
  }) as ReefPlacement

describe('the reef picture', () => {
  it('has a picture of every thing at every level, and of each water', () => {
    for (const item of REEF_CATALOG) {
      if (item.kind === 'water') {
        expect(PICTURES).toContain(`home-${item.id}.jpg`)
        continue
      }
      expect((SPRITES as Record<string, number[][]>)[item.id], item.id).toHaveLength(3)
      for (const level of [1, 2, 3]) {
        expect(PICTURES).toContain(`${item.id}-${level}.png`)
      }
    }
  })

  it('shows what is in the middle of Home Reef, buildings too, and leaves out the rest', () => {
    const plot = PLOTS.find((p) => p.id === 'home-1')!
    const far = PLOTS.find((p) => p.id === 'cafe-row-1')!
    render(
      <ReefScene
        water="deep"
        label="Reef"
        onItemClick={() => {}}
        items={[
          thing({ mine: true }),
          thing({ id: 'b', itemId: 'library', level: 2, plotId: plot.id, x: plot.x, y: plot.y }),
          thing({ id: 'c', itemId: 'gallery', plotId: far.id, x: far.x, y: far.y }),
        ]}
      />,
    )
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Clownfish, level 1, added by you',
      'Library, level 2, added by a classmate',
    ])
  })

  it('turns a spot in the picture into whole world units and back', () => {
    const spot = pictureToWorld(101, 55)
    expect(Number.isInteger(spot.x) && Number.isInteger(spot.y)).toBe(true)
    expect(worldToPicture(spot.x, spot.y).x).toBeCloseTo(101, 0)
  })
})
