// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AttemptHistory } from '@/app/components/teacher/AttemptHistory'
import type { AttemptRow } from '@/lib/attempts'
import type { FinishedPlay } from '@/lib/games'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
afterEach(cleanup)

const play = (id: string, completedAt: string, score: number, points: number) =>
  ({
    id,
    content_id: 'c1',
    completed_at: completedAt,
    score,
    total: 3,
    points,
    stars: 1,
  }) as FinishedPlay

const rows: AttemptRow[] = [
  {
    key: '0:q1',
    number: 1,
    round: 0,
    prompt: '3 x 4 = ?',
    answer: '12',
    rightAnswer: '12',
    result: 'right',
    points: 750,
    breakdown: { base: 500, speed: 250, streak: 0 },
    seconds: 5,
  },
  {
    key: '0:q2',
    number: 2,
    round: 0,
    prompt: '6 x 7 = ?',
    answer: '36',
    rightAnswer: '42',
    result: 'wrong',
    points: 0,
    breakdown: { base: 0, speed: 0, streak: 0 },
    seconds: 3.2,
  },
  {
    key: '0:q3',
    number: 3,
    round: 0,
    prompt: '9 x 9 = ?',
    answer: 'Ran out of time',
    rightAnswer: '81',
    result: 'timeout',
    points: 0,
    breakdown: null,
    seconds: null,
  },
]

function renderHistory(load = vi.fn().mockResolvedValue(rows)) {
  render(
    <AttemptHistory
      gameTitle="Times tables"
      showPoints
      plays={[
        play('p1', '2026-11-30T15:00:00Z', 1, 750),
        play('p2', '2026-12-01T16:30:00Z', 2, 1800),
      ]}
      loadAttempt={load}
      onClose={() => {}}
    />,
  )
  return load
}

describe('AttemptHistory', () => {
  it('lists every play, newest first, with its score and points', () => {
    renderHistory()
    const summaries = screen
      .getAllByText(/of 3 right/)
      .map((el) => el.closest('summary')!.textContent)
    expect(summaries[0]).toMatch(/Attempt 2/)
    expect(summaries[0]).toMatch(/2 of 3 right/)
    expect(summaries[0]).toMatch(/1800 points/)
    expect(summaries[1]).toMatch(/Attempt 1/)
  })

  it('loads a play when it is opened and shows each question', async () => {
    const load = renderHistory()
    const first = screen.getByText(/Attempt 1/).closest('details')!
    first.open = true
    fireEvent(first, new Event('toggle'))
    expect(load).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }))
    const table = await within(first).findByRole('table')
    const cells = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((r) =>
        within(r)
          .getAllByRole('cell')
          .map((c) => c.textContent),
      )
    expect(cells[0]).toEqual([
      '1',
      '3 x 4 = ?',
      '12',
      '12',
      '✓ Right',
      '750 (500 + 250 speed)',
      '5.0 s',
    ])
    expect(cells[1]).toEqual(['2', '6 x 7 = ?', '36', '42', '✗ Wrong', '0', '3.2 s'])
    expect(cells[2]).toEqual([
      '3',
      '9 x 9 = ?',
      'Ran out of time',
      '81',
      '⏱ Time ran out',
      '0',
      '—',
    ])
    // Opening it again doesn't load it twice.
    first.open = false
    fireEvent(first, new Event('toggle'))
    first.open = true
    fireEvent(first, new Event('toggle'))
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('says when a play could not be loaded', async () => {
    renderHistory(vi.fn().mockRejectedValue(new Error('offline')))
    const first = screen.getByText(/Attempt 1/).closest('details')!
    first.open = true
    fireEvent(first, new Event('toggle'))
    expect(await within(first).findByRole('alert')).toBeTruthy()
  })
})
