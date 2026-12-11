import { useState } from 'react'
import { deleteStudentData, flagStudentName, removeStudent } from '@/lib/classes'
import type { ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'

/**
 * The roster's actions on one student, with the error or notice they leave. Each clears the last
 * message, runs, and reloads the class (`onChanged`) when it succeeds.
 */
export function useRosterActions(classId: string, className: string, onChanged: () => void) {
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function act(work: () => Promise<void>) {
    setError(null)
    setNotice(null)
    try {
      await work()
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  function remove(student: ClassStudent) {
    if (!window.confirm(`Remove ${student.displayName} from this class? Their scores stay.`)) return
    void act(() => removeStudent(classId, student.studentId))
  }

  function deleteData(student: ClassStudent) {
    const ok = window.confirm(
      `Delete ${student.displayName}'s data in ${className}? This removes them from the class and ` +
        'deletes their plays, answers and reviews here. If they are in no other class, their whole ' +
        'account is deleted. This cannot be undone.',
    )
    if (!ok) return
    void act(async () => {
      const wholeAccount = await deleteStudentData(classId, student.studentId)
      setNotice(
        wholeAccount
          ? `${student.displayName}'s account and all of their data were deleted.`
          : `${student.displayName}'s data in this class was deleted. They are still in another class.`,
      )
    })
  }

  function toggleNameFlag(student: ClassStudent) {
    void act(async () => {
      await flagStudentName(student.studentId, !student.nameFlagged)
      setNotice(
        student.nameFlagged
          ? `${student.displayName}'s name shows to classmates again.`
          : `${student.displayName}'s name is hidden from classmates. They'll be asked to choose a new one.`,
      )
    })
  }

  return { error, setError, notice, act, remove, deleteData, toggleNameFlag }
}
