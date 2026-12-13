// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClassDetail } from '@/app/components/teacher/ClassDetail'
import { StudentProfile } from '@/app/components/teacher/StudentProfile'
import type { ClassRow, ClassStudent } from '@/lib/classes'
import type { ClassGame, FinishedPlay } from '@/lib/games'

// Written against the class page and student profile before they were split; it checks what a
// teacher sees and that a failed switch flips back.

const api = vi.hoisted(() => ({
  setLeaderboard: vi.fn(),
  setJoinLocked: vi.fn(),
}))
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/lib/classes', async (real) => ({
  ...(await real<object>()),
  listClassStudents: async () => [student],
  setLeaderboard: api.setLeaderboard,
  setJoinLocked: api.setJoinLocked,
}))
vi.mock('@/lib/games', async (real) => ({
  ...(await real<object>()),
  listTeacherGames: async () => [game],
  listPlaySessions: async (_ids: string[], opts?: { practice?: boolean }) =>
    opts?.practice ? [practicePlay] : [play],
}))
vi.mock('@/lib/folders', () => ({ listFolders: async () => [], MAX_FOLDER_NAME: 60 }))
vi.mock('@/lib/results', async (real) => ({
  ...(await real<object>()),
  listPlayAnswers: async () => [],
  listGoalProgress: async () => new Map(),
}))
afterEach(cleanup)

const questionSet = {
  version: 1,
  title: 'Set',
  gradeLevel: 4,
  questions: [{ id: 'q1', prompt: '2 + 2?', choices: ['4', '5'], answerIndex: 0 }],
}
const game = {
  id: 'g1',
  class_id: 'c1',
  content_id: 'content-1',
  template: 'quiz',
  title: 'Adding',
  questionSet,
  labels: { subject: null, tags: [] },
  student_ids: null,
  due_at: null,
} as unknown as ClassGame
const student: ClassStudent = {
  studentId: 's1',
  displayName: 'Ana Lopez',
  nameFlagged: false,
  nameLocked: false,
  joinedAt: '2026-11-02T12:00:00Z',
  supports: {} as ClassStudent['supports'],
}
const play = {
  id: 'p1',
  game_instance_id: 'g1',
  student_id: 's1',
  score: 3,
  total: 4,
  completed_at: '2026-11-05T12:00:00Z',
} as unknown as FinishedPlay
const practicePlay = { ...play, id: 'p2', score: 1, total: 2 } as unknown as FinishedPlay
const classRow = {
  id: 'c1',
  name: 'Room 4',
  grade_level: 4,
  join_code: 'ABC123',
  join_locked: false,
  leaderboard_enabled: false,
  rewards_enabled: true,
  reef_enabled: false,
} as unknown as ClassRow

describe('ClassDetail', () => {
  it('shows the code, counts, average and tabs once loaded', async () => {
    render(
      <ClassDetail
        classRow={classRow}
        tab="games"
        resultsGameId={null}
        exploreReef={false}
        onClassChanged={() => {}}
        studentId={null}
      />,
    )
    expect(screen.getByText('ABC123')).toBeTruthy()
    const tiles = document.querySelector('.tiles') as HTMLElement
    await waitFor(() => expect(within(tiles).getByText('75%')).toBeTruthy())
    expect(within(tiles).getByText('Right answers across 1 plays')).toBeTruthy()
    expect(screen.getByRole('tab', { name: /Games/ }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('tab', { name: /Students/ }).textContent).toBe('Students 1')
    expect(screen.getByText('Adding')).toBeTruthy()
    for (const tour of ['class-summary', 'join-code', 'class-settings', 'class-tabs']) {
      expect(document.querySelector(`[data-tour="${tour}"]`)).not.toBeNull()
    }
  })

  it('flips a switch back and says why when saving fails', async () => {
    api.setLeaderboard.mockRejectedValueOnce(new Error('No network'))
    render(
      <ClassDetail
        classRow={classRow}
        tab="settings"
        resultsGameId={null}
        exploreReef={false}
        onClassChanged={() => {}}
        studentId={null}
      />,
    )
    const board = screen.getByRole('switch', { name: /leaderboard/ }) as HTMLInputElement
    fireEvent.click(board)
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('No network'))
    expect(board.checked).toBe(false)
  })

  it('closes joining and says so on the code tile', async () => {
    api.setJoinLocked.mockResolvedValueOnce(undefined)
    render(
      <ClassDetail
        classRow={classRow}
        tab="games"
        resultsGameId={null}
        exploreReef={false}
        onClassChanged={() => {}}
        studentId={null}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Close joining' }))
    expect(screen.getByText('Closed to new students')).toBeTruthy()
    expect(api.setJoinLocked).toHaveBeenCalledWith('c1', true)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reopen joining' })).toBeTruthy())
  })
})

describe('StudentProfile', () => {
  it('shows their tiles, games table, practice and empty work list', async () => {
    render(<StudentProfile classId="c1" student={student} games={[game]} plays={[play]} />)
    expect(screen.getByRole('heading', { name: 'Ana Lopez' })).toBeTruthy()
    const row = screen.getByRole('row', { name: /Adding/ })
    expect(within(row).getByText('3 of 4')).toBeTruthy()
    expect(within(row).getByRole('button', { name: '1 play' })).toBeTruthy()
    await waitFor(() =>
      expect(screen.getByText(/1 practice round, 1 of 2 questions right/)).toBeTruthy(),
    )
    await waitFor(() =>
      expect(
        screen.getByText('Nothing to work on: every question answered so far was right.'),
      ).toBeTruthy(),
    )
  })
})
