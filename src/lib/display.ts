// Reading options, remembered per device: an easier-to-read font (Lexend) and high contrast.
// Applied as data attributes on <html>; the CSS swaps its variables.

export type DisplayPrefs = { easyFont: boolean; highContrast: boolean }

const KEY = 'koral:display'
const FONT_URL = 'https://fonts.googleapis.com/css2?family=Lexend:wght@400;500;600;700&display=swap'

export function readDisplay(): DisplayPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<DisplayPrefs>
    return { easyFont: saved.easyFont === true, highContrast: saved.highContrast === true }
  } catch {
    return { easyFont: false, highContrast: false }
  }
}

/** Applies the options to the page, and saves them when `save` is set. */
export function applyDisplay(prefs: DisplayPrefs, { save = false } = {}): void {
  const root = document.documentElement
  if (prefs.easyFont) {
    root.dataset.font = 'easy'
    // The font loads only for those who turn it on.
    if (!document.querySelector(`link[href="${FONT_URL}"]`)) {
      const link = document.createElement('link')
      link.rel = 'stylesheet'
      link.href = FONT_URL
      document.head.append(link)
    }
  } else delete root.dataset.font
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
