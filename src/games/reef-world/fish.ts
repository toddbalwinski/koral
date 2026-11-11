import type { Scene } from 'phaser'
import { avatarKey } from '@/lib/avatars'
import type { Avatar } from '@/lib/avatars'
import { FISH_H, FISH_W, fishShapes } from '@/lib/fishShapes'

const num = (hex: string) => parseInt(hex.slice(1), 16)

/** Paints an avatar into a texture (once per look) and returns its key. */
export function drawFishTexture(scene: Scene, avatar: Avatar): string {
  const key = `fish-${avatarKey(avatar)}`
  if (scene.textures.exists(key)) return key
  const g = scene.make.graphics({}, false)
  for (const s of fishShapes(avatar)) {
    g.fillStyle(num(s.fill), s.alpha ?? 1)
    if (s.t === 'ellipse') g.fillEllipse(s.x, s.y, s.w, s.h)
    else if (s.t === 'circle') g.fillCircle(s.x, s.y, s.r)
    else {
      g.beginPath().moveTo(s.pts[0][0], s.pts[0][1])
      for (const [x, y] of s.pts.slice(1)) g.lineTo(x, y)
      g.closePath().fillPath()
    }
  }
  g.generateTexture(key, FISH_W, FISH_H)
  g.destroy()
  return key
}
