// Reading options, remembered per device: a reading font (Lexend or OpenDyslexic) and high contrast.
// Applied as data attributes on <html>; the CSS swaps its variables and the games read them too.
// Fonts are bundled with the app (no third-party font server sees students' devices).

export type ReadingFont = 'standard' | 'easy' | 'dyslexic'
export type DisplayPrefs = { font: ReadingFont; highContrast: boolean }

const KEY = 'koral:display'
const FONTS: readonly ReadingFont[] = ['standard', 'easy', 'dyslexic']

/** The CSS font stack for each reading font; the games use the same names. */
export const FONT_STACKS: Record<Exclude<ReadingFont, 'standard'>, string> = {
  easy: "'Lexend Variable', 'Lexend', system-ui, sans-serif",
  dyslexic: "'OpenDyslexic', 'Lexend Variable', system-ui, sans-serif",
}

export function parseDisplay(raw: string | null): DisplayPrefs {
  try {
    const saved = JSON.parse(raw ?? '{}') as {
      font?: unknown
      easyFont?: unknown
      highContrast?: unknown
    }
    // Before OpenDyslexic, the only choice was an on/off "easyFont".
    const font = FONTS.includes(saved.font as ReadingFont)
      ? (saved.font as ReadingFont)
      : saved.easyFont === true
        ? 'easy'
        : 'standard'
    return { font, highContrast: saved.highContrast === true }
  } catch {
    return { font: 'standard', highContrast: false }
  }
}

export function readDisplay(): DisplayPrefs {
  try {
    return parseDisplay(localStorage.getItem(KEY))
  } catch {
    return parseDisplay(null)
  }
}

// The font files load only for those who turn a font on.
function loadFont(font: ReadingFont): Promise<unknown> {
  if (font === 'easy') return import('@fontsource-variable/lexend')
  if (font === 'dyslexic') {
    return Promise.all([
      import('@fontsource/opendyslexic/400.css'),
      import('@fontsource/opendyslexic/700.css'),
    ])
  }
  return Promise.resolve()
}

/** Loads both reading fonts, so the reading menu can show each one in its own letters. */
export function preloadReadingFonts(): void {
  void Promise.all([loadFont('easy'), loadFont('dyslexic')]).catch(() => {})
}

/** Applies the options to the page, and saves them when `save` is set. */
export function applyDisplay(prefs: DisplayPrefs, { save = false } = {}): void {
  const root = document.documentElement
  if (prefs.font === 'standard') delete root.dataset.font
  else {
    root.dataset.font = prefs.font
    void loadFont(prefs.font).catch(() => {
      // Offline: the page keeps its fallback letters.
    })
  }
  if (prefs.highContrast) root.dataset.contrast = 'high'
  else delete root.dataset.contrast
  if (save) {
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs))
    } catch {
      // Private mode: the choice lasts for this visit.
    }
  }
}
