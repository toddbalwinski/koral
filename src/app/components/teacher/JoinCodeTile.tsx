import type { useJoinCode } from '@/app/hooks/useJoinCode'

/** The class code tile: the code, Copy, New code, and Close or Reopen joining. */
export function JoinCodeTile({ join }: { join: ReturnType<typeof useJoinCode> }) {
  return (
    <div className="tile tile--code" data-tour="join-code">
      <dt>Class code</dt>
      <dd className="tile-value join-code-value">{join.code}</dd>
      {join.joinLocked && <dd className="tile-note">Closed to new students</dd>}
      <dd className="join-code-actions">
        <button
          type="button"
          className="button button--secondary button--small"
          onClick={() => void join.copyCode()}
        >
          {join.copied ? 'Copied' : 'Copy code'}
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={() => void join.newCode()}
        >
          New code
        </button>
        <button
          type="button"
          className="button button--ghost button--small"
          aria-pressed={join.joinLocked}
          onClick={() => void join.toggleJoining(!join.joinLocked)}
        >
          {join.joinLocked ? 'Reopen joining' : 'Close joining'}
        </button>
      </dd>
      {join.codeError && (
        <dd className="form-error" role="alert">
          {join.codeError}
        </dd>
      )}
    </div>
  )
}
