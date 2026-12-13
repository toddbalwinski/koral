import type { KeyboardEvent, MouseEvent } from 'react'
import SPRITES from '@/app/components/reef/sprites.json'
import {
  PICTURE_SCALE,
  REEF_HEIGHT,
  REEF_WIDTH,
  pictureToWorld,
  reefCatalogItem,
  reefPoint,
  worldToPicture,
} from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

// The picture is made of the reef world's own art, photographed by scripts/reef-picture.mjs: Home
// Reef in each water, and every thing on its own at each level (sprites.json has their sizes, in
// world units). Phaser isn't needed to show it.
const WATERS = ['deep', 'sunlit', 'twilight', 'glow-night']
const homePicture = (water: string) =>
  `/reef/picture/home-${WATERS.includes(water) ? water : 'deep'}.jpg`

/** Corals and creatures are small next to a building; a little larger, they read in a picture. */
const FREE_SCALE = 1.35

/** The picture of one thing at a level and its size in the picture's units, or null without art. */
function spriteFor(item: ReefPlacement) {
  const sizes = (SPRITES as Record<string, number[][]>)[item.itemId]
  if (!sizes) return null
  const level = Math.min(sizes.length, Math.max(1, item.level))
  const scale = (item.plotId ? 1 : FREE_SCALE) / PICTURE_SCALE
  const [w, h] = sizes[level - 1]
  return { href: `/reef/picture/${item.itemId}-${level}.png`, w: w * scale, h: h * scale }
}

/** A single item on its own (for the shop's cards). */
export function ReefItemIcon({ itemId }: { itemId: string }) {
  const item = reefCatalogItem(itemId)
  if (!item || item.kind === 'water') {
    return <img className="reef-icon reef-icon--wide" src={homePicture(itemId)} alt="" />
  }
  // Buildings have their own shop picture (scripts/reef-icons.mjs).
  return item.size ? (
    <img className="reef-icon reef-icon--wide" src={`/reef/${item.id}.png`} alt="" />
  ) : (
    <img className="reef-icon" src={`/reef/picture/${item.id}-1.png`} alt="" />
  )
}

type ReefSceneProps = {
  items: readonly ReefPlacement[]
  water: string
  /** Read by screen readers. */
  label: string
  selectedId?: string | null
  /** Makes each item a button. */
  onItemClick?: (item: ReefPlacement) => void
  /** Makes the whole reef a place to put something; gets reef coordinates. */
  onSpotClick?: (spot: { x: number; y: number }) => void
}

/** The middle of the class's Home Reef, as a still picture with everything placed there. */
export function ReefScene({
  items,
  water,
  label,
  selectedId,
  onItemClick,
  onSpotClick,
}: ReefSceneProps) {
  // Further down is nearer: draw from the top of the picture down so lower things overlap.
  // Things in other parts of the reef only show in the world scene.
  const placed = items
    .filter((i) => i.x !== null && i.y !== null)
    .map((item) => ({
      item,
      at: worldToPicture(item.x!, item.y!),
      sprite: spriteFor(item),
    }))
    .filter(({ at }) => at.x >= 0 && at.x <= REEF_WIDTH && at.y >= 0 && at.y <= REEF_HEIGHT)
    .sort((a, b) => a.at.y - b.at.y)
  return (
    <svg
      className={onSpotClick ? 'reef-scene reef-scene--placing' : 'reef-scene'}
      viewBox={`0 0 ${REEF_WIDTH} ${REEF_HEIGHT}`}
      role={onItemClick ? 'group' : 'img'}
      aria-label={label}
      onClick={
        onSpotClick
          ? (e) => {
              const at = reefPoint(e.currentTarget, e.clientX, e.clientY)
              onSpotClick(pictureToWorld(at.x, at.y))
            }
          : undefined
      }
    >
      <image href={homePicture(water)} width={REEF_WIDTH} height={REEF_HEIGHT} />
      {placed.map(({ item, at, sprite }) => {
        if (!sprite) return null
        const name = reefCatalogItem(item.itemId)?.name ?? 'Something'
        const who = item.mine ? 'you' : (item.addedBy ?? 'a classmate')
        const ring = Math.max(sprite.w, sprite.h) / 2 + 3
        return (
          <g
            key={item.id}
            transform={`translate(${at.x} ${at.y})`}
            className="reef-item"
            {...(onItemClick && {
              role: 'button',
              tabIndex: 0,
              'aria-label': `${name}, level ${item.level}, added by ${who}`,
              'aria-pressed': item.id === selectedId,
              onClick: (e: MouseEvent) => {
                e.stopPropagation()
                onItemClick(item)
              },
              // Focus selects, so the dashed ring shows keyboard users where they are.
              onFocus: () => onItemClick(item),
              onKeyDown: (e: KeyboardEvent) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onItemClick(item)
                }
              },
            })}
          >
            {item.id === selectedId && (
              <circle r={ring} fill="none" stroke="#ffffff" strokeWidth="2" strokeDasharray="5 4" />
            )}
            <image
              href={sprite.href}
              x={-sprite.w / 2}
              y={-sprite.h / 2}
              width={sprite.w}
              height={sprite.h}
            />
          </g>
        )
      })}
    </svg>
  )
}
