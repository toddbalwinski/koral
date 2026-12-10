// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InviteTeacherDialog } from '@/app/components/teacher/InviteTeacherDialog'
import type * as teacherInvites from '@/lib/teacherInvites'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
const invites = [{ code: 'OPEN2345', expires_at: '2026-12-24T12:00:00Z' }]
const createTeacherInvite = vi.fn(() => Promise.resolve('NEWC0DE9'))
vi.mock('@/lib/teacherInvites', async (importOriginal) => ({
  ...(await importOriginal<typeof teacherInvites>()),
  listOpenInvites: () => Promise.resolve(invites),
  createTeacherInvite: () => createTeacherInvite(),
}))
afterEach(cleanup)
// jsdom has no <dialog> methods.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}

describe('InviteTeacherDialog', () => {
  it('lists open invites with their expiry', async () => {
    render(<InviteTeacherDialog onClose={vi.fn()} />)
    expect(await screen.findByText('OPEN2345')).toBeTruthy()
    expect(screen.getByText(/^Expires Dec 24/)).toBeTruthy()
  })

  it('makes a code and copies it', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    Object.assign(navigator, { clipboard: { writeText } })
    render(<InviteTeacherDialog onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Make an invite code' }))
    expect(await screen.findByText('NEWC0DE9')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Copy' }))
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith('NEWC0DE9'))
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy()
  })

  it("says why when a code can't be made", async () => {
    createTeacherInvite.mockRejectedValueOnce(new Error('You have 10 open invites.'))
    render(<InviteTeacherDialog onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Make an invite code' }))
    expect((await screen.findByRole('alert')).textContent).toContain('10 open invites')
  })
})
