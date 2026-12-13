// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GamesPanel } from '@/app/components/teacher/GamesPanel'
import type { ClassGame } from '@/lib/games'

const api = vi.hoisted(() => ({ archiveGame: vi.fn(async () => {}) }))
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/lib/games', async (real) => ({ ...(await real<object>()), ...api }))
afterEach(cleanup)

const questionSet = {
  version: 1,
  title: 'Set',
  gradeLevel: 4,
  questions: [{ id: 'q1', prompt: '2 + 2?', choices: ['4', '5'], answerIndex: 0 }],
}

function game(id: string, template: string, title: string): ClassGame {
  return {
    id,
    class_id: 'class-1',
    content_id: 'content-1',
    template,
    title,
    questionSet,
    labels: { subject: null, tags: [] },
    student_ids: null,
  } as unknown as ClassGame
}

describe('GamesPanel', () => {
  it("lists a game whose template this version doesn't know (as Quiz) instead of crashing", () => {
    // The shared hosted database can hold a game saved by another branch (e.g. puffer-launch).
    render(
      <GamesPanel
        classId="class-1"
        gradeLevel={4}
        games={[
          game('g1', 'fish-catch', 'Known game'),
          game('g2', 'some-future-game', 'Future game'),
        ]}
        folders={[]}
        onFoldersChanged={() => {}}
        students={[]}
        sessions={[]}
        onChanged={() => {}}
        resultsGameId={null}
      />,
    )
    expect(screen.getByText('Known game')).toBeTruthy()
    expect(screen.getByText('Future game')).toBeTruthy()
    expect(screen.getAllByText(/Quiz ·/)).toHaveLength(1)
  })

  it('groups games by folder, keeps archived ones apart, and archives from the menu', async () => {
    const onChanged = vi.fn()
    render(
      <GamesPanel
        classId="class-1"
        gradeLevel={4}
        games={[
          { ...game('g1', 'quiz', 'Tables'), folder_id: 'f1' },
          game('g2', 'quiz', 'Loose one'),
          { ...game('g3', 'quiz', 'Old one'), archived_at: '2026-12-01T00:00:00Z' },
        ]}
        folders={[{ id: 'f1', class_id: 'class-1', name: 'Unit 1' }]}
        onFoldersChanged={() => {}}
        students={[]}
        sessions={[]}
        onChanged={onChanged}
        resultsGameId={null}
      />,
    )
    const folder = screen.getByRole('region', { name: 'Unit 1' })
    expect(within(folder).getByText('Tables')).toBeTruthy()
    expect(within(folder).queryByText('Loose one')).toBeNull()
    expect(screen.queryByText('Old one')).toBeNull()

    fireEvent.click(within(folder).getByText('Archive'))
    await waitFor(() => expect(onChanged).toHaveBeenCalled())
    expect(api.archiveGame).toHaveBeenCalledWith('g1', true)

    fireEvent.click(screen.getByRole('button', { name: /^Archived/ }))
    expect(screen.queryByText('Tables')).toBeNull()
    fireEvent.click(screen.getByText('Restore'))
    await waitFor(() => expect(api.archiveGame).toHaveBeenLastCalledWith('g3', false))
  })
})
