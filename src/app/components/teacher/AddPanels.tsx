import type { AddPanel } from '@/app/components/teacher/BuilderNav'
import { QuestionBankPicker } from '@/app/components/teacher/QuestionBankPicker'
import { QuestionImport } from '@/app/components/teacher/QuestionImport'
import { WorksheetImport } from '@/app/components/teacher/WorksheetImport'
import type { WorksheetSuggestions } from '@/app/components/teacher/WorksheetImport'
import { addBankQuestions, addSavedQuestions } from '@/lib/questionSetDraft'
import type { DraftQuestion, QuestionSetDraft } from '@/lib/questionSetDraft'

/** The open adding panel, if any: spreadsheet import, worksheet draft, or the question bank. */
export function AddPanels({
  panel,
  draft,
  template,
  onChange,
  onImported,
  onClose,
}: {
  panel: AddPanel | null
  draft: QuestionSetDraft
  template: string | null
  onChange: (draft: QuestionSetDraft) => void
  onImported: (questions: DraftQuestion[], suggestions?: WorksheetSuggestions) => void
  onClose: () => void
}) {
  return (
    <>
      {panel === 'import' && <QuestionImport onClose={onClose} onAdd={onImported} />}
      {panel === 'worksheet' && (
        <WorksheetImport
          gradeLevel={draft.gradeLevel}
          template={template}
          onClose={onClose}
          onAdd={onImported}
        />
      )}
      {panel === 'bank' && (
        <QuestionBankPicker
          initialGrade={draft.gradeLevel}
          onClose={onClose}
          onAdd={(questions) => onChange(addBankQuestions(draft, questions))}
          onAddSaved={(questions) => onChange(addSavedQuestions(draft, questions))}
        />
      )}
    </>
  )
}
