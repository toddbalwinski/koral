type ShuffleFieldsProps = {
  shuffleQuestions: boolean
  shuffleChoices: boolean
  onChange: (next: { shuffleQuestions: boolean; shuffleChoices: boolean }) => void
}

/** The two per-game shuffle checkboxes, shared by the new and edit game forms. */
export function ShuffleFields({ shuffleQuestions, shuffleChoices, onChange }: ShuffleFieldsProps) {
  return (
    <>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={shuffleQuestions}
          onChange={(e) => onChange({ shuffleQuestions: e.target.checked, shuffleChoices })}
        />
        <span>Shuffle the order of questions</span>
      </label>
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={shuffleChoices}
          onChange={(e) => onChange({ shuffleQuestions, shuffleChoices: e.target.checked })}
        />
        <span>Shuffle the answer choices</span>
      </label>
    </>
  )
}
