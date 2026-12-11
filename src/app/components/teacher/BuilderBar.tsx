import { builderAlert } from '@/lib/questionList'

/** The builder's top bar (Back, heading, ready count, save) and the alert under it. */
export function BuilderBar({
  headingId,
  heading,
  ready,
  count,
  primaryLabel,
  onPrimary,
  pending,
  onClose,
  error,
  hasErrors,
  problemQuestions,
}: {
  headingId: string
  heading: string
  ready: number
  count: number
  primaryLabel: string
  onPrimary: () => void
  pending: boolean
  onClose: () => void
  /** A save error from the server. */
  error: string | null
  /** Any field has a problem. */
  hasErrors: boolean
  /** How many questions have a problem. */
  problemQuestions: number
}) {
  return (
    <>
      <header className="builder-bar">
        <button type="button" className="button button--ghost button--small" onClick={onClose}>
          Back
        </button>
        <h2 id={headingId} className="builder-heading">
          {heading}
        </h2>
        <span className="builder-count num">
          {ready} of {count} ready
        </span>
        <button
          type="button"
          className="button button--primary builder-primary"
          onClick={onPrimary}
          disabled={pending}
        >
          {primaryLabel}
        </button>
      </header>
      {(error || hasErrors) && (
        <p className="builder-alert form-error" role="alert">
          {builderAlert(error, problemQuestions)}
        </p>
      )}
    </>
  )
}
