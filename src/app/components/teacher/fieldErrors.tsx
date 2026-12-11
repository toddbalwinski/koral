import type { ReactNode } from 'react'

export type ErrorProps =
  { 'aria-invalid': true; 'aria-describedby': string } | { 'aria-invalid': false }

/**
 * For each field key: the aria attributes that tie a field to its problem, and the problem shown
 * under it (or nothing). `errorId` names the message element.
 */
export function fieldErrors(errors: ReadonlyMap<string, string>, errorId: (key: string) => string) {
  function errorProps(key: string): ErrorProps {
    return errors.get(key)
      ? { 'aria-invalid': true, 'aria-describedby': errorId(key) }
      : { 'aria-invalid': false }
  }
  function fieldError(key: string): ReactNode {
    const message = errors.get(key)
    if (!message) return null
    return (
      <p id={errorId(key)} className="field-error">
        {message}
      </p>
    )
  }
  return { errorProps, fieldError }
}
