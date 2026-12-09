// Kenney CC0 sprites shared by the games (see src/games/assets/kenney/CREDITS.md), bundled by Vite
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
import shipRed from '@/games/assets/kenney/pirate/ship-red.png'
import shipGreen from '@/games/assets/kenney/pirate/ship-green.png'
import shipBlue from '@/games/assets/kenney/pirate/ship-blue.png'
import hull from '@/games/assets/kenney/pirate/hull.png'
import sail from '@/games/assets/kenney/pirate/sail.png'
import mast from '@/games/assets/kenney/pirate/mast.png'
import seaRock from '@/games/assets/kenney/pirate/rock.png'
import palmA from '@/games/assets/kenney/pirate/palm-a.png'
import palmB from '@/games/assets/kenney/pirate/palm-b.png'
import galleryWall from '@/games/assets/kenney/gallery/bg-wood.png'
import curtain from '@/games/assets/kenney/gallery/curtain.png'
import curtainTop from '@/games/assets/kenney/gallery/curtain-top.png'
import galleryGrass from '@/games/assets/kenney/gallery/grass1.png'
import galleryWaterBack from '@/games/assets/kenney/gallery/water1.png'
import galleryWaterFront from '@/games/assets/kenney/gallery/water2.png'
import galleryCloud from '@/games/assets/kenney/gallery/cloud1.png'
import galleryTree from '@/games/assets/kenney/gallery/tree-pine.png'
import stick from '@/games/assets/kenney/gallery/stick-metal.png'
import duckYellow from '@/games/assets/kenney/gallery/duck-yellow.png'
import duckBrown from '@/games/assets/kenney/gallery/duck-brown.png'
import duckWhite from '@/games/assets/kenney/gallery/duck-white.png'
import duckTarget from '@/games/assets/kenney/gallery/duck-outline-target-yellow.png'
import duckBack from '@/games/assets/kenney/gallery/duck-back.png'
import crosshair from '@/games/assets/kenney/gallery/crosshair-white-large.png'

/** Phaser.Textures.WrapMode.CLAMP_TO_EDGE (gl.CLAMP_TO_EDGE); a type-only phaser import keeps this module light. */
const CLAMP_TO_EDGE = 33071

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
  shipRed,
  shipGreen,
  shipBlue,
  hull,
  sail,
  mast,
  seaRock,
  palmA,
  palmB,
  galleryWall,
  curtain,
  curtainTop,
  galleryGrass,
  galleryWaterBack,
  galleryWaterFront,
  galleryCloud,
  galleryTree,
  stick,
  duckYellow,
  duckBrown,
  duckWhite,
  duckTarget,
  duckBack,
  crosshair,
}

export type ArtName = keyof typeof ART
export const artKey = (name: ArtName) => `kenney-${name}`

/** Queues the named images (all by default) in a scene's preload; textures already loaded are skipped. */
export function loadArt(scene: Scene, names = Object.keys(ART) as ArtName[]) {
  for (const name of names) {
    const key = artKey(name)
    if (scene.textures.exists(key)) continue
    scene.load.image(key, ART[name])
    // WebGL repeats power-of-two textures (most Kenney sprites are 64x64), so smoothing bleeds a
    // sprite's opaque bottom row onto its top edge as a faint line. Clamp instead.
    scene.load.once(`filecomplete-image-${key}`, () =>
      scene.textures.get(key).source[0].setWrap(CLAMP_TO_EDGE, CLAMP_TO_EDGE),
    )
  }
}
