import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { StatusScreen } from '@/app/components/StatusScreen'
import { reportError } from '@/lib/errorReporting'

/** Shows a friendly screen instead of a blank page when rendering crashes, and reports it. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean; message: string }
> {
  state = { failed: false, message: '' }

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, message: error instanceof Error ? error.message : String(error) }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(
      error,
      `Crash${info.componentStack ? ` in ${info.componentStack.trim().split('\n')[0]}` : ''}`,
    )
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <StatusScreen message="Something went wrong. We've noted it. Reloading usually fixes it.">
        <button type="button" className="button button--primary" onClick={() => location.reload()}>
          Reload
        </button>
        {/* Development and demo builds say what broke, so it can be fixed; users never see it. */}
        {import.meta.env.DEV && this.state.message && (
          <p className="muted">
            <code>{this.state.message}</code>
          </p>
        )}
      </StatusScreen>
    )
  }
}
