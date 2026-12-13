import { useState } from 'react'
import { isMuted, setMuted } from '@/games/sound'

/** Game sounds and music, on or off on this device (the same switch as in a game's top bar). */
export function SoundSwitch() {
  const [on, setOn] = useState(() => !isMuted())
  return (
    <label className="switch-field">
      <input
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked)
          setMuted(!e.target.checked)
        }}
      />
      <span>
        Sounds and music
        <small>In games, on this device.</small>
      </span>
    </label>
  )
}
