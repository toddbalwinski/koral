// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClassReef } from '@/app/components/ClassReef'
import type { ReefPlacement } from '@/lib/reef'

// Written against the reef panel before it was split: what teachers and students see, removing
// an item, a switch that fails to save, and setting a class goal.

const api = vi.hoisted(() => ({
  reload: vi.fn(),
  removeReefItem: vi.fn(),
  setReefPaused: vi.fn(),
  setReefGoal: vi.fn(),
}))
const item: ReefPlacement = {
  id: 'r1',
  itemId: 'kelp',
  x: 10,
  y: 10,
  level: 2,
  addedBy: 'Ana L.',
  mine: false,
  spent: 30,
  plotId: null,
  changedAt: '2026-12-01T00:00:00Z',
  cheers: 2,
  cheeredToday: false,
}
vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/app/hooks/useClassReef', () => ({
  useClassReef: () => ({
    data: { unlocked: 1, average: 2, active: 3, items: [item] },
    reload: api.reload,
  }),
}))
vi.mock('@/app/components/ReefScene', () => ({
  ReefScene: ({ onItemClick }: { onItemClick?: (i: ReefPlacement) => void }) => (
    <button type="button" onClick={() => onItemClick?.(item)}>
      reef item
    </button>
  ),
}))
vi.mock('@/lib/classes', async (real) => ({
  ...(await real<object>()),
  removeReefItem: api.removeReefItem,
  setReefPaused: api.setReefPaused,
  setReefGoal: api.setReefGoal,
}))
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const teacherReef = (
  <ClassReef
    classId="c1"
    className="Room 4"
    audience="teacher"
    settings={{ paused: false, nameTags: true }}
    goal={{ stars: 3, reward: 'Extra recess', by: null }}
  />
)

describe('ClassReef', () => {
  it('shows the teacher the count, the goal, and who added an item, and removes it', async () => {
    api.removeReefItem.mockResolvedValueOnce(undefined)
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(teacherReef)
    expect(screen.getByText(/1 thing$/)).toBeTruthy()
    expect(screen.getByText(/counts the 3 students who played/)).toBeTruthy()
    expect(screen.getByText(/for Extra recess\. Now 2, 1 to go\./)).toBeTruthy()
    expect(screen.getByText('Select anything on the reef to see who added it.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'reef item' }))
    expect(screen.getByRole('status').textContent).toMatch(/added by Ana L\. \(30 coins\)\./)
    expect(screen.getByRole('status').textContent).toMatch(/2 cheers from classmates\./)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Remove and refund' }))
    })
    expect(window.confirm).toHaveBeenCalledWith(expect.stringMatching(/give back 30 coins\?$/))
    expect(api.removeReefItem).toHaveBeenCalledWith('r1')
    expect(api.reload).toHaveBeenCalled()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('flips Pause building back and says why when saving fails', async () => {
    api.setReefPaused.mockRejectedValueOnce(new Error('No network'))
    render(teacherReef)
    fireEvent.click(screen.getByRole('button', { name: 'Pause building' }))
    expect(screen.getByRole('button', { name: 'Let students build again' })).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('No network'))
    expect(screen.getByRole('button', { name: 'Pause building' })).toBeTruthy()
  })

  it('changes the class goal', async () => {
    api.setReefGoal.mockResolvedValueOnce(undefined)
    render(teacherReef)
    fireEvent.click(screen.getByRole('button', { name: 'Change the class goal' }))
    const form = screen.getByRole('form', { name: 'Class reef goal' })
    fireEvent.change(screen.getByLabelText(/Average stars/), { target: { value: '1.5' } })
    await act(async () => {
      fireEvent.submit(form)
    })
    expect(api.setReefGoal).toHaveBeenCalledWith('c1', {
      stars: 1.5,
      reward: 'Extra recess',
      by: null,
    })
    expect(screen.queryByRole('form')).toBeNull()
    expect(screen.getByText(/Reached!/)).toBeTruthy()
  })

  it('shows students a bar to the next unlock and the shop link', () => {
    render(<ClassReef classId="c1" className="Room 4" audience="student" canShop />)
    expect(screen.getByText('Next:')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Add to the reef' }).getAttribute('href')).toBe(
      '/reef/c1',
    )
    expect(screen.queryByRole('button', { name: 'Pause building' })).toBeNull()
  })
})
