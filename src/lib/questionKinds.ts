import type { Kind } from '@/lib/questionSetDraft'

/** The question types a teacher picks from in the builder, with each one's help line. */
export const KINDS: { value: Kind; label: string; note: string }[] = [
  {
    value: 'choice',
    label: 'Multiple choice',
    note: 'Pick the circle next to the correct answer.',
  },
  { value: 'tf', label: 'True or false', note: 'Pick the circle next to the correct answer.' },
  {
    value: 'blank',
    label: 'Fill in the blank (word bank)',
    note: 'Students tap the word that fills the blank. Plays in every game.',
  },
  {
    value: 'text',
    label: 'Fill in the blank (typed)',
    note: "Students type the missing word. Any answer listed counts; case and extra spaces don't matter. Plays in the Quiz game.",
  },
  {
    value: 'number',
    label: 'Number answer',
    note: 'Students type a number. 1/2 and 0.5 count as the same. Plays in the Quiz game.',
  },
  {
    value: 'multi',
    label: 'Pick all that apply',
    note: 'Check every right answer. Students must pick exactly those. Plays in the Quiz game.',
  },
  {
    value: 'order',
    label: 'Put in order',
    note: 'Type the items in the right order, first at the top. Students see them shuffled. Plays in the Quiz game.',
  },
  {
    value: 'match',
    label: 'Matching',
    note: 'Type each item and what it matches with. Students see the matches shuffled. Plays in the Quiz game.',
  },
]

/** The help line shown above a question type's answer rows. */
export function kindNote(kind: Kind): string | undefined {
  return KINDS.find((k) => k.value === kind)?.note
}
