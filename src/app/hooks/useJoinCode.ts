import { useState } from 'react'
import { useOptimisticToggle } from '@/app/hooks/useOptimisticToggle'
import { refreshJoinCode, setJoinLocked } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'

/**
 * The class code: copy it, make a new one, close or reopen joining. The code changes only when
 * the teacher asks (it's usually posted somewhere, like Google Classroom), and joining can be
 * closed without changing it.
 */
export function useJoinCode(classRow: ClassRow) {
  const [code, setCode] = useState(classRow.join_code)
  const [copied, setCopied] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [joinLocked, toggleJoining] = useOptimisticToggle(
    classRow.join_locked,
    (locked) => setJoinLocked(classRow.id, locked),
    setCodeError,
  )

  async function copyCode() {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  async function newCode() {
    const ok = window.confirm(
      'Make a new class code? Students already in the class stay. Anyone joining from now on needs the new code, so update it wherever you posted the old one.',
    )
    if (!ok) return
    setCodeError(null)
    try {
      setCode(await refreshJoinCode(classRow.id))
    } catch (err) {
      setCodeError(errorMessage(err))
    }
  }

  return { code, copied, codeError, joinLocked, copyCode, newCode, toggleJoining }
}
