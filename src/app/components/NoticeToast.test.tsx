// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NoticeToast } from '@/app/components/NoticeToast'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const notice = { id: 1, title: "You can't play Maze right now", text: "It's closed." }

describe('NoticeToast', () => {
  it('goes away by itself, but waits while pointed at', () => {
    const onClose = vi.fn()
    render(<NoticeToast notice={notice} onClose={onClose} />)
    const toast = screen.getByRole('status').firstElementChild!
    fireEvent.mouseEnter(toast)
    act(() => void vi.advanceTimersByTime(60_000))
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.mouseLeave(toast)
    act(() => void vi.advanceTimersByTime(10_000))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('keeps an empty live region on the page when there is nothing to say', () => {
    render(<NoticeToast notice={null} onClose={() => {}} />)
    expect(screen.getByRole('status').textContent).toBe('')
  })
})
