// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type * as Classes from '@/lib/classes'
import type * as Results from '@/lib/results'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const flagStudentName = vi.fn(() => Promise.resolve())
vi.mock('@/lib/classes', async (importOriginal) => ({
  ...(await importOriginal<typeof Classes>()),
  flagStudentName,
}))
vi.mock('@/lib/results', async (importOriginal) => ({
  ...(await importOriginal<typeof Results>()),
  listGoalProgress: () => Promise.resolve(new Map()),
}))
afterEach(cleanup)

const { StudentsPanel } = await import('@/app/components/teacher/StudentsPanel')

const supports = { extraTime: 1, readAloud: false, fewerChoices: false }
const ana = {
  studentId: 'ana',
  displayName: 'Ana B.',
  joinedAt: '2026-11-01T10:00:00Z',
  supports,
  nameFlagged: false,
  nameLocked: false,
} as Classes.ClassStudent
const ben = { ...ana, studentId: 'ben', displayName: 'Ben C.', nameLocked: true }
const review = { id: 'g1', title: 'Review', due_at: null, student_ids: ['ana'] }

function renderPanel(onChanged = () => {}) {
  render(
    <StudentsPanel
      classId="c1"
      className="Room 4"
      joinCode="ABC123"
      students={[ana, ben]}
      games={[review] as never}
      sessions={[]}
      onChanged={onChanged}
    />,
  )
}

describe('StudentsPanel', () => {
  it('lists each student with their pill and a dash where a group game is not theirs', async () => {
    renderPanel()
    expect(screen.getAllByText('Ana B.').length).toBeGreaterThan(0)
    expect(screen.getByText('Name set by you')).toBeTruthy()
    expect(screen.getByTitle('Not assigned to this student')).toBeTruthy()
    await waitFor(() => expect(screen.getByText('Download gradebook (CSV)')).toBeTruthy())
  })

  it('flags a name from the More menu, says so, and reloads the class', async () => {
    const onChanged = vi.fn()
    renderPanel(onChanged)
    fireEvent.click(screen.getAllByText('Flag name')[0])
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(flagStudentName).toHaveBeenCalledWith('ana', true)
    expect(screen.getByRole('status').textContent).toContain('hidden from classmates')
  })

  it('opens the supports editor under the student and closes it on Cancel', () => {
    renderPanel()
    fireEvent.click(screen.getByLabelText('Change supports for Ana B.'))
    expect(screen.getByRole('form', { name: 'Supports for Ana B.' })).toBeTruthy()
    fireEvent.click(screen.getByText('Cancel'))
    expect(screen.queryByRole('form', { name: 'Supports for Ana B.' })).toBeNull()
  })
})
