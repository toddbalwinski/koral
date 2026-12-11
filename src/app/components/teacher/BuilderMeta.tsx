import type { ErrorProps } from '@/app/components/teacher/fieldErrors'
import { SetLabelsFields } from '@/app/components/teacher/SetLabelsFields'
import { issueKey, LIMITS } from '@/lib/questionSet'
import type { QuestionSetDraft } from '@/lib/questionSetDraft'
import { GRADE_LEVELS } from '@/lib/types'
import type { GradeLevel } from '@/lib/types'
import type { ReactNode } from 'react'

/** The set's title, grade, subject and tags. Enter in the title opens the first question. */
export function BuilderMeta({
  draft,
  onChange,
  titleId,
  gradeId,
  onTitleEnter,
  errorProps,
  fieldError,
}: {
  draft: QuestionSetDraft
  onChange: (draft: QuestionSetDraft) => void
  titleId: string
  gradeId: string
  onTitleEnter: () => void
  errorProps: (key: string) => ErrorProps
  fieldError: (key: string) => ReactNode
}) {
  return (
    <>
      <div className="builder-meta">
        <label className="field builder-title" htmlFor={titleId}>
          <span>Question set title</span>
          <input
            id={titleId}
            value={draft.title}
            onChange={(e) => onChange({ ...draft, title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              onTitleEnter()
            }}
            placeholder="e.g. Fractions review"
            maxLength={LIMITS.title}
            {...errorProps(issueKey.title)}
          />
          {fieldError(issueKey.title)}
        </label>
        <label className="field" htmlFor={gradeId}>
          <span>Grade</span>
          <select
            id={gradeId}
            value={draft.gradeLevel}
            onChange={(e) =>
              onChange({ ...draft, gradeLevel: Number(e.target.value) as GradeLevel })
            }
            {...errorProps(issueKey.gradeLevel)}
          >
            {GRADE_LEVELS.map((g) => (
              <option key={g} value={g}>
                Grade {g}
              </option>
            ))}
          </select>
          {fieldError(issueKey.gradeLevel)}
        </label>
      </div>
      <SetLabelsFields
        value={draft}
        onChange={({ subject, tags }) => onChange({ ...draft, subject, tags })}
      />
    </>
  )
}
