import type { GameObjects } from 'phaser'

// Answer labels on game targets (a fish, a bubble, a sandcastle sign) must show the whole answer,
// as big as the target allows. A long answer like "(7 × 10) + (7 × 8)" reads far better on two lines
// than squeezed onto one, and two answers that start the same ("(7 × 10) + (7 × 8)" and
// "(7 × 10) + (7 × 18)") must never be cut to look alike. So a label is tried on one line and wrapped
// onto more (at spaces, never inside a word, never dropping a line), and kept at whichever size shows
// all of it biggest.

/** Room for a label: width and height in game pixels. */
export type LabelBox = { width: number; height: number }

/** A way of laying out the label: its size at scale 1. */
export type LabelLayout = { width: number; height: number }

/** The scale (at most 1) at which `layout` fits the best of `boxes`. */
export function scaleToFit(layout: LabelLayout, boxes: readonly LabelBox[]): number {
  let best = 0
  for (const box of boxes) {
    const scale = Math.min(1, box.width / layout.width, box.height / layout.height)
    if (scale > best) best = scale
  }
  return best
}

/** The layout that fits biggest (the first on a tie, so fewer lines win), and its scale. */
export function bestLayout(
  layouts: readonly LabelLayout[],
  boxes: readonly LabelBox[],
): { index: number; scale: number } {
  let index = 0
  let scale = -1
  layouts.forEach((layout, i) => {
    const s = scaleToFit(layout, boxes)
    if (s > scale + 1e-6) {
      index = i
      scale = s
    }
  })
  return { index, scale }
}

/** Wrap widths that split one line of `width` px into about 2, 3, ... `maxLines` lines. */
export function wrapWidths(width: number, maxLines: number): number[] {
  const widths: number[] = []
  for (let lines = 2; lines <= maxLines; lines++) widths.push(Math.ceil((width * 1.1) / lines))
  return widths
}

/**
 * Fits a Phaser text label into its target: one line, or wrapped onto up to `maxLines` lines, scaled
 * down only as much as needed for the whole label to fit one of `boxes`. Returns the scale used (1
 * when it fits as is). The text is centred; its origin is left as the caller set it.
 */
export function fitLabel(
  text: GameObjects.Text,
  boxes: LabelBox | readonly LabelBox[],
  maxLines = 3,
): number {
  const list = Array.isArray(boxes) ? boxes : [boxes as LabelBox]
  text.setScale(1).setAlign('center').setWordWrapWidth(null)
  const oneLine = { width: text.width, height: text.height }
  const layouts: LabelLayout[] = [oneLine]
  const wraps: (number | null)[] = [null]
  if (scaleToFit(oneLine, list) < 1 && maxLines > 1) {
    for (const wrap of wrapWidths(oneLine.width, maxLines)) {
      text.setWordWrapWidth(wrap)
      layouts.push({ width: text.width, height: text.height })
      wraps.push(wrap)
    }
  }
  const { index, scale } = bestLayout(layouts, list)
  text.setWordWrapWidth(wraps[index])
  text.setScale(scale)
  return scale
}
