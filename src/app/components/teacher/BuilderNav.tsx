import type { BuilderQuestions } from '@/app/hooks/useBuilderQuestions'
import { questionNeeds } from '@/lib/questionSetDraft'
import type { DraftQuestion } from '@/lib/questionSetDraft'

export type AddPanel = 'bank' | 'import' | 'worksheet'

/** The builder's sidebar: every question (with what it still needs) and the ways to add more. */
export function BuilderNav({
  questions,
  problemQuestions,
  builder,
  addQuestionId,
  panel,
  onPanel,
}: {
  questions: readonly DraftQuestion[]
  problemQuestions: ReadonlySet<number>
  builder: BuilderQuestions
  addQuestionId: string
  panel: AddPanel | null
  onPanel: (panel: AddPanel | null) => void
}) {
  const togglePanel = (which: AddPanel) => onPanel(panel === which ? null : which)
  return (
    <nav className="builder-nav" aria-label="Questions">
      <div className="builder-nav-head">
        <span className="builder-nav-title">
          Questions <span className="muted num">{questions.length}</span>
        </span>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={builder.toggleAll}
        >
          {builder.allOpen ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <ol className="builder-toc">
        {questions.map((q, i) => (
          <TocItem
            key={q.key}
            question={q}
            number={i + 1}
            problem={problemQuestions.has(i)}
            current={builder.current === q.key}
            onSelect={() => builder.select(q)}
          />
        ))}
      </ol>
      <div className="builder-nav-add">
        <button
          id={addQuestionId}
          type="button"
          className="button button--secondary button--small"
          onClick={() => builder.addQuestion()}
        >
          + Question
        </button>
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() => builder.addQuestion(true)}
        >
          + True/false
        </button>
        <PanelButton open={panel === 'bank'} onClick={() => togglePanel('bank')}>
          From the question bank
        </PanelButton>
        <PanelButton open={panel === 'import'} onClick={() => togglePanel('import')}>
          Import from a spreadsheet
        </PanelButton>
        <PanelButton open={panel === 'worksheet'} onClick={() => togglePanel('worksheet')}>
          From a worksheet
        </PanelButton>
      </div>
    </nav>
  )
}

function PanelButton({
  open,
  onClick,
  children,
}: {
  open: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      className="button button--ghost button--small"
      onClick={onClick}
      aria-expanded={open}
    >
      {children}
    </button>
  )
}

/** "Fix this question" when it has a problem, else what it still needs (or nothing). */
export function NeedsTag({ problem, needs }: { problem: boolean; needs: string | null }) {
  if (!problem && !needs) return null
  return (
    <span className={problem ? 'builder-toc-need builder-toc-need--bad' : 'builder-toc-need'}>
      {problem ? 'Fix this question' : needs}
    </span>
  )
}

function TocItem({
  question,
  number,
  problem,
  current,
  onSelect,
}: {
  question: DraftQuestion
  number: number
  problem: boolean
  current: boolean
  onSelect: () => void
}) {
  const needs = questionNeeds(question)
  const tone = problem ? ' builder-toc-item--bad' : needs ? ' builder-toc-item--needs' : ''
  return (
    <li>
      <button
        type="button"
        className={`builder-toc-item${tone}`}
        aria-current={current ? 'true' : undefined}
        onClick={onSelect}
      >
        <span className="builder-toc-num num">{number}</span>
        <span className="builder-toc-text">
          <span className="builder-toc-prompt">
            {question.prompt.trim() || 'Untitled question'}
          </span>
          <NeedsTag problem={problem} needs={needs} />
        </span>
      </button>
    </li>
  )
}
