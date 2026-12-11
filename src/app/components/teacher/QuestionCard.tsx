import type { ReactNode } from 'react'
import { NeedsTag } from '@/app/components/teacher/BuilderNav'
import type { BuilderIds } from '@/app/components/teacher/builderIds'
import type { ErrorProps } from '@/app/components/teacher/fieldErrors'
import { QuestionChoices } from '@/app/components/teacher/QuestionChoices'
import { QuestionPicture } from '@/app/components/teacher/QuestionPicture'
import type { BuilderQuestions } from '@/app/hooks/useBuilderQuestions'
import { KINDS, kindNote } from '@/lib/questionKinds'
import { issueKey, LIMITS } from '@/lib/questionSet'
import {
  draftAnswer,
  kindOf,
  questionNeeds,
  rowLimits,
  toTrueFalse,
  withType,
} from '@/lib/questionSetDraft'
import type { DraftQuestion, Kind } from '@/lib/questionSetDraft'

type CardProps = {
  question: DraftQuestion
  index: number
  /** Questions in the set. */
  count: number
  isOpen: boolean
  /** It has a problem from the last save attempt. */
  problem: boolean
  banked: boolean
  onBank: () => void
  ids: BuilderIds
  builder: BuilderQuestions
  errorProps: (key: string) => ErrorProps
  fieldError: (key: string) => ReactNode
}

/** One question in the builder: a head that folds it (with move, bank, remove) and its fields. */
export function QuestionCard({
  question,
  index,
  count,
  isOpen,
  problem,
  banked,
  onBank,
  ids,
  builder,
  errorProps,
  fieldError,
}: CardProps) {
  const number = index + 1
  const needs = questionNeeds(question)
  const answer = draftAnswer(question)
  return (
    <li
      id={ids.card(question)}
      className={isOpen ? 'question-card question-card--open' : 'question-card'}
      aria-current={builder.current === question.key ? 'true' : undefined}
      onFocus={() => builder.setCurrent(question.key)}
    >
      <div className="question-card-head">
        <button
          type="button"
          className="question-card-toggle"
          aria-expanded={isOpen}
          aria-controls={ids.body(question)}
          onClick={() => builder.toggle(question)}
        >
          <span className="question-card-chevron" aria-hidden="true" />
          <span id={ids.label(question)} className="question-card-label">
            Question {number}
          </span>
          {!isOpen && (
            <span className="question-card-summary">
              {question.prompt.trim() || 'Untitled question'}
              {answer ? <span className="muted"> · Answer: {answer}</span> : null}
            </span>
          )}
          {!isOpen && <NeedsTag problem={problem} needs={needs} />}
        </button>
        <div className="question-card-tools">
          <button
            id={ids.up(question)}
            type="button"
            className="button button--ghost button--small"
            onClick={() => builder.moveQuestion(index, -1)}
            disabled={index === 0}
            aria-label={`Move question ${number} up`}
          >
            ↑
          </button>
          <button
            id={ids.down(question)}
            type="button"
            className="button button--ghost button--small"
            onClick={() => builder.moveQuestion(index, 1)}
            disabled={index === count - 1}
            aria-label={`Move question ${number} down`}
          >
            ↓
          </button>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={onBank}
            disabled={banked}
            aria-label={`Save question ${number} to your bank`}
          >
            {banked ? 'Saved' : 'Save to bank'}
          </button>
          <button
            type="button"
            className="button button--danger button--small"
            onClick={() => builder.removeQuestion(index)}
            disabled={count === 1}
            aria-label={`Remove question ${number}`}
          >
            Remove
          </button>
        </div>
      </div>

      {isOpen && (
        <QuestionCardBody
          question={question}
          index={index}
          ids={ids}
          builder={builder}
          errorProps={errorProps}
          fieldError={fieldError}
        />
      )}
    </li>
  )
}

/** The open card's fields: type, question, picture, answer rows, explanation and skill. */
function QuestionCardBody({
  question,
  index,
  ids,
  builder,
  errorProps,
  fieldError,
}: Pick<CardProps, 'question' | 'index' | 'ids' | 'builder' | 'errorProps' | 'fieldError'>) {
  const number = index + 1
  const kind = kindOf(question)
  // Rows with no right-answer control: typed answers, items in order, matches.
  const limits = rowLimits(question)
  return (
    <div
      id={ids.body(question)}
      className="question-card-body"
      role="group"
      aria-labelledby={ids.label(question)}
    >
      <label className="field question-type">
        <span>Question type</span>
        <select
          value={kind}
          onChange={(e) => {
            const next = e.target.value as Kind
            builder.updateQuestion(
              index,
              next === 'tf' ? toTrueFalse(question) : withType(question, next),
            )
          }}
        >
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field" htmlFor={ids.prompt(question)}>
        <span className="visually-hidden">Question {number}</span>
        <input
          id={ids.prompt(question)}
          className="question-prompt"
          value={question.prompt}
          onChange={(e) => builder.updateQuestion(index, { prompt: e.target.value })}
          onKeyDown={(e) => builder.handlePromptKey(e, question)}
          placeholder={
            question.type === 'blank' || question.type === 'text'
              ? 'Write the sentence with ___ for the blank, e.g. The cat ___ on the mat.'
              : 'Type the question, e.g. 7 × 8 = ?'
          }
          maxLength={LIMITS.prompt}
          {...errorProps(issueKey.question(index, 'prompt'))}
        />
        {fieldError(issueKey.question(index, 'prompt'))}
        {fieldError(issueKey.question(index, 'id'))}
      </label>
      <QuestionPicture
        image={question.image}
        imageAlt={question.imageAlt}
        label={`question ${number}`}
        onChange={(picture) => builder.updateQuestion(index, picture)}
      />
      {fieldError(issueKey.question(index, 'image'))}

      <QuestionChoices
        question={question}
        index={index}
        limits={limits}
        answerName={ids.answerName(question)}
        note={kindNote(kind)}
        choiceId={ids.choice}
        errorProps={errorProps}
        fieldError={fieldError}
        onUpdate={(patch) => builder.updateQuestion(index, patch)}
        onRemoveChoice={(c, focusId) => builder.removeChoice(index, c, focusId)}
        onChoiceKey={(e, c) => builder.handleChoiceKey(e, index, question, c)}
        focusLater={builder.focusLater}
      />
      <label className="field question-why">
        <span>
          Why is it right? <small>Optional. Students see it after a wrong answer.</small>
        </span>
        <input
          value={question.explanation}
          onChange={(e) => builder.updateQuestion(index, { explanation: e.target.value })}
          placeholder="e.g. 7 × 8 is seven eights: 8, 16, 24, 32, 40, 48, 56."
          maxLength={LIMITS.explanation}
          {...errorProps(issueKey.question(index, 'explanation'))}
        />
        {fieldError(issueKey.question(index, 'explanation'))}
      </label>
      <label className="field question-topic">
        <span>
          Skill <small>Optional. Insights show how the class does per skill.</small>
        </span>
        <input
          value={question.topic}
          onChange={(e) => builder.updateQuestion(index, { topic: e.target.value })}
          placeholder="e.g. Fractions"
          maxLength={LIMITS.topic}
          list="question-topics"
          {...errorProps(issueKey.question(index, 'topic'))}
        />
        {fieldError(issueKey.question(index, 'topic'))}
      </label>
    </div>
  )
}
