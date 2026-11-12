import { useState } from 'react'
import { FishSvg } from '@/app/components/FishSvg'
import { ACCESSORIES, PATTERNS, SPECIES, SWATCHES, validAvatar } from '@/lib/avatars'
import type { Avatar } from '@/lib/avatars'

const LABEL = (id: string) => id.replace('-', ' ').replace(/^./, (c) => c.toUpperCase())

/** Radio buttons in a labelled group; real inputs, so the keyboard and screen readers just work. */
function Choice({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string
  name: string
  options: { id: string; label: string }[]
  value: string
  onChange: (id: string) => void
}) {
  return (
    <fieldset className="avatar-choice">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.id} className="avatar-option">
          <input
            type="radio"
            name={name}
            value={o.id}
            checked={value === o.id}
            onChange={() => onChange(o.id)}
          />
          <span>{o.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** Pick a fish: species, colour, pattern and accessory, with a live preview. */
export function AvatarEditor({
  value,
  onSave,
  busy = false,
}: {
  value: Avatar
  onSave: (avatar: Avatar) => void
  busy?: boolean
}) {
  const [avatar, setAvatar] = useState(value)
  const set = <K extends keyof Avatar>(key: K, v: Avatar[K]) =>
    setAvatar((a) => ({ ...a, [key]: v }))

  return (
    <form
      className="avatar-editor"
      onSubmit={(e) => {
        e.preventDefault()
        if (validAvatar(avatar)) onSave(avatar)
      }}
    >
      <div className="avatar-preview">
        <FishSvg avatar={avatar} label="Your fish" />
      </div>
      <Choice
        legend="Kind of fish"
        name="species"
        options={SPECIES.map((s) => ({ id: s, label: LABEL(s) }))}
        value={avatar.species}
        onChange={(id) => set('species', id as Avatar['species'])}
      />
      <Choice
        legend="Colour"
        name="colour"
        options={SWATCHES.map((s) => ({ id: s.hex, label: s.name }))}
        value={avatar.colour}
        onChange={(id) => set('colour', id)}
      />
      <Choice
        legend="Pattern"
        name="pattern"
        options={PATTERNS.map((p) => ({ id: p, label: LABEL(p) }))}
        value={avatar.pattern}
        onChange={(id) => set('pattern', id as Avatar['pattern'])}
      />
      <Choice
        legend="Accessory"
        name="accessory"
        options={[
          { id: 'none', label: 'None' },
          ...ACCESSORIES.map((a) => ({ id: a, label: LABEL(a) })),
        ]}
        value={avatar.accessory ?? 'none'}
        onChange={(id) => set('accessory', id === 'none' ? null : (id as Avatar['accessory']))}
      />
      <button type="submit" className="button button--primary" disabled={busy}>
        Save my fish
      </button>
    </form>
  )
}
