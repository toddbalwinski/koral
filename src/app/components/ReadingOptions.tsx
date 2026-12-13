import { useEffect, useState } from 'react'
import { applyDisplay, preloadReadingFonts, readDisplay } from '@/lib/display'
import type { DisplayPrefs, ReadingFont } from '@/lib/display'

const READING_FONTS: { value: ReadingFont; label: string; hint: string }[] = [
  { value: 'standard', label: 'Standard', hint: 'The usual letters.' },
  { value: 'easy', label: 'Easy to read', hint: 'Wider, clearer letters.' },
  { value: 'dyslexic', label: 'OpenDyslexic', hint: 'Heavy bottoms keep letters from flipping.' },
]

/** The reading font and strong colours, saved on this device as soon as they change. */
export function ReadingOptions() {
  const [display, setDisplay] = useState(readDisplay)
  // Each choice shows its own letters, so both fonts are needed here.
  useEffect(preloadReadingFonts, [])
  function change(next: Partial<DisplayPrefs>) {
    const prefs = { ...display, ...next }
    setDisplay(prefs)
    applyDisplay(prefs, { save: true })
  }
  return (
    <div className="reading-options">
      <fieldset className="reading-fonts">
        <legend>Letters</legend>
        {READING_FONTS.map((option) => (
          <label key={option.value} className={`reading-font reading-font--${option.value}`}>
            <input
              type="radio"
              name="reading-font"
              value={option.value}
              checked={display.font === option.value}
              onChange={() => change({ font: option.value })}
            />
            <span>
              {option.label}
              <small>{option.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <label className="switch-field">
        <input
          type="checkbox"
          role="switch"
          checked={display.highContrast}
          onChange={(e) => change({ highContrast: e.target.checked })}
        />
        <span>
          Strong colours
          <small>Darker text and lines.</small>
        </span>
      </label>
    </div>
  )
}
