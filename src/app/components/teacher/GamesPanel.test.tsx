// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GamesPanel } from '@/app/components/teacher/GamesPanel'
import type { ClassGame } from '@/lib/games'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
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
})
