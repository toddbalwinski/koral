import { FONT_STACKS } from '@/lib/display'

// Values every scene shares. Scenes are laid out on this fixed canvas; Phaser scales it to fit.
export const GAME_WIDTH = 800
export const GAME_HEIGHT = 600
const GAME_FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif'

/** The page's <html> reading options (src/lib/display.ts sets them); empty outside a browser. */
function readingOptions(): DOMStringMap {
  return typeof document === 'undefined' ? {} : document.documentElement.dataset
}

/** The font for game text: the rounded game font, or the reading font the player chose. */
export function gameFont(): string {
  const font = readingOptions().font
  return font === 'easy' || font === 'dyslexic' ? FONT_STACKS[font] : GAME_FONT
}

/** True when the player turned on strong colours (high contrast). */
export function strongColours(): boolean {
  return readingOptions().contrast === 'high'
}

/**
 * Strong colours outline game text: a near-black outline for light text, white for dark text.
 * Colours that aren't #rgb / #rrggbb count as light (game text is white or navy).
 */
export function contrastStroke(color: string): string {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1]
  if (!hex) return '#000d1a'
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  // Perceived brightness (ITU-R BT.601), 0-255.
  return 0.299 * r + 0.587 * g + 0.114 * b > 140 ? '#000d1a' : '#ffffff'
}
