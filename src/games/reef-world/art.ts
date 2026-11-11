import type { GameObjects, Scene } from 'phaser'
import { BUILDINGS } from '@/games/reef-world/buildings'
import type { Level } from '@/games/reef-world/buildings'
import { GAME_FONT } from '@/games/shared/constants'
import { reefCatalogItem } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'
import { PLOTS, PLOT_FOOTPRINT, districtById } from '@/lib/reefWorld'

/** Draws one placed thing. Real building art registers here by item id (Tasks 10-12). */
export function buildArt(scene: Scene, p: ReefPlacement): GameObjects.Container {
  const art = BUILDINGS[p.itemId]
  if (art) {
    return art
      .build(scene, Math.min(3, Math.max(1, p.level)) as Level)
      .setPosition(p.x ?? 0, p.y ?? 0)
  }
  const item = reefCatalogItem(p.itemId)
  const plot = PLOTS.find((q) => q.id === p.plotId)
  const box = plot ? PLOT_FOOTPRINT[plot.size] * 0.8 : 70 + p.level * 12
  const ground = districtById(plot?.district ?? item?.district ?? 'home').palette.ground
  const body = scene.add.graphics()
  body.fillStyle(0x000000, 0.18).fillEllipse(0, box * 0.42, box * 0.9, box * 0.18)
  body.fillStyle(ground, 1).fillRoundedRect(-box / 2, -box / 2, box, box, plot ? 16 : box / 2)
  body
    .lineStyle(4, 0x0b2a4a, 0.5)
    .strokeRoundedRect(-box / 2, -box / 2, box, box, plot ? 16 : box / 2)
  const label = scene.add
    .text(0, 0, item?.name ?? 'Something', {
      fontFamily: GAME_FONT,
      fontSize: plot ? '26px' : '18px',
      color: '#0b2a4a',
      align: 'center',
      wordWrap: { width: box - 12 },
    })
    .setOrigin(0.5)
  const container = scene.add.container(p.x ?? 0, p.y ?? 0, [body, label])
  container.setSize(box, box)
  return container
}
