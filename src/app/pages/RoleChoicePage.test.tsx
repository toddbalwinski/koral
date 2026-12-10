// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RoleChoicePage } from '@/app/pages/RoleChoicePage'

const rpc = vi.fn()
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => rpc(...args) } }))
afterEach(cleanup)
beforeEach(() => rpc.mockReset())

const profile = { id: 'me', role: 'teacher', display_name: 'Sam' }

describe('RoleChoicePage', () => {
  it('a student picks their role without a code', async () => {
    rpc.mockResolvedValue({ data: { ...profile, role: 'student' }, error: null })
    const onChosen = vi.fn()
    render(<RoleChoicePage onChosen={onChosen} />)
    fireEvent.click(screen.getByRole('button', { name: /I'm a student/ }))
    await vi.waitFor(() => expect(onChosen).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith('set_my_role', { new_role: 'student' })
  })

  it('a teacher is asked for an invite code, which is sent with the role', async () => {
    rpc.mockResolvedValue({ data: profile, error: null })
    const onChosen = vi.fn()
    render(<RoleChoicePage onChosen={onChosen} />)
    fireEvent.click(screen.getByRole('button', { name: /I'm a teacher/ }))
    expect(rpc).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: 'abcd2345' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue as a teacher' }))
    await vi.waitFor(() => expect(onChosen).toHaveBeenCalledWith(profile))
    expect(rpc).toHaveBeenCalledWith('set_my_role', {
      new_role: 'teacher',
      invite_code: 'abcd2345',
    })
  })

  it('a wrong code gets a kind, plain message and no role', async () => {
    // The server answers a wrong code with no profile (not an error), so it can count tries.
    rpc.mockResolvedValue({ data: null, error: null })
    const onChosen = vi.fn()
    render(<RoleChoicePage onChosen={onChosen} />)
    fireEvent.click(screen.getByRole('button', { name: /I'm a teacher/ }))
    fireEvent.change(screen.getByLabelText('Invite code'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Continue as a teacher' }))
    expect((await screen.findByRole('alert')).textContent).toBe(
      "That code didn't work. Ask the teacher who invited you for a new one.",
    )
    expect(onChosen).not.toHaveBeenCalled()
  })

  it('Back returns to the two choices', () => {
    render(<RoleChoicePage onChosen={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /I'm a teacher/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('button', { name: /I'm a student/ })).toBeTruthy()
  })
})
