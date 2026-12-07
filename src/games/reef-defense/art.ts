// Reef Defense art: Kenney CC0 sprites (see src/games/assets/kenney/CREDITS.md), bundled by Vite
// so the CSP needs no new origin.
import type { Scene } from 'phaser'
import pathSand from '@/games/assets/kenney/td/path-sand.png'
import baseA from '@/games/assets/kenney/td/base-a.png'
import baseB from '@/games/assets/kenney/td/base-b.png'
import baseC from '@/games/assets/kenney/td/base-c.png'
import baseD from '@/games/assets/kenney/td/base-d.png'
import headDart from '@/games/assets/kenney/td/head-dart.png'
import headCannon from '@/games/assets/kenney/td/head-cannon.png'
import headNet from '@/games/assets/kenney/td/head-net.png'
import headRocket from '@/games/assets/kenney/td/head-rocket.png'
import shotDart from '@/games/assets/kenney/td/shot-dart.png'
import shotCannon from '@/games/assets/kenney/td/shot-cannon.png'
import shotRocket from '@/games/assets/kenney/td/shot-rocket.png'
import fishGreen from '@/games/assets/kenney/fish/fish-green.png'
import fishPink from '@/games/assets/kenney/fish/fish-pink.png'
import fishRed from '@/games/assets/kenney/fish/fish-red.png'
import fishOrange from '@/games/assets/kenney/fish/fish-orange.png'
import fishPuffer from '@/games/assets/kenney/fish/fish-brown.png'
import fishEel from '@/games/assets/kenney/fish/fish-grey-long-a.png'
import bubble from '@/games/assets/kenney/fish/bubble-a.png'
import weedPink from '@/games/assets/kenney/fish/seaweed-pink-a.png'
import weedOrange from '@/games/assets/kenney/fish/seaweed-orange-a.png'
import weedGreen from '@/games/assets/kenney/fish/seaweed-green-a.png'
import rockA from '@/games/assets/kenney/fish/rock-a.png'

export const ART = {
  pathSand,
  baseA,
  baseB,
  baseC,
  baseD,
  headDart,
  headCannon,
  headNet,
  headRocket,
  shotDart,
  shotCannon,
  shotRocket,
  fishGreen,
  fishPink,
  fishRed,
  fishOrange,
  fishPuffer,
  fishEel,
  bubble,
  weedPink,
  weedOrange,
  weedGreen,
  rockA,
}

export const artKey = (name: keyof typeof ART) => `rd-${name}`

/** Queues every image in the scene's preload (Phaser skips keys it already has). */
export function loadArt(scene: Scene) {
  for (const [name, url] of Object.entries(ART)) {
    const key = artKey(name as keyof typeof ART)
    if (!scene.textures.exists(key)) scene.load.image(key, url)
  }
}
