// Pearl Drop's rules, kept out of the scene so they can be tested.

/** Where column `index` of `count` sits across a canvas `width` wide. */
export function columnX(index: number, count: number, width: number): number {
  return (width * (index + 1)) / (count + 1)
}

/** How long a pearl takes to sink: staggered, so pearls land one at a time (slowest 9 s). */
export function sinkMs(index: number, count: number): number {
  // Spread the landings out by column order rather than position, so the right answer isn't predictable.
  const order = [2, 0, 3, 1].filter((i) => i < count)
  const slot = order.indexOf(index)
  return 6000 + (slot < 0 ? index : slot) * 1000
}

/**
 * The column the clam should move to for a step (-1 left, +1 right) or a chosen column, kept on the
 * board. Returns the current column when the move would leave it.
 */
export function stepColumn(current: number, step: number, count: number): number {
  const next = current + step
  return next < 0 || next >= count ? current : next
}

/** A pearl landing in `column` is caught when the clam is there and not moving between columns. */
export function catches(clamColumn: number, clamMoving: boolean, column: number): boolean {
  return !clamMoving && clamColumn === column
}
