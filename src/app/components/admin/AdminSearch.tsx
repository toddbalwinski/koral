import { useState } from 'react'
import type { ReactNode } from 'react'
import { ADMIN_PAGE_SIZE } from '@/lib/adminApi'

/** The search box over an admin list (it searches on Enter or the button, not on every key). */
export function AdminSearch({
  label,
  initial,
  onSearch,
  children,
}: {
  label: string
  initial: string
  onSearch: (search: string) => void
  children?: ReactNode
}) {
  const [text, setText] = useState(initial)
  return (
    <form
      className="admin-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(text.trim())
      }}
    >
      <label className="field">
        <span>{label}</span>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {children}
      <button type="submit" className="button button--secondary">
        Search
      </button>
    </form>
  )
}

/** "51-100 of 320" with Previous and Next; nothing when it all fits on one page. */
export function AdminPager({
  page,
  total,
  onPage,
}: {
  page: number
  total: number
  onPage: (page: number) => void
}) {
  if (total <= ADMIN_PAGE_SIZE) return null
  const from = page * ADMIN_PAGE_SIZE + 1
  const to = Math.min(total, from + ADMIN_PAGE_SIZE - 1)
  return (
    <div className="button-row">
      <button
        type="button"
        className="button button--secondary button--small"
        disabled={page === 0}
        onClick={() => onPage(page - 1)}
      >
        ← Previous
      </button>
      <span className="muted num">
        {from}-{to} of {total}
      </span>
      <button
        type="button"
        className="button button--secondary button--small"
        disabled={to >= total}
        onClick={() => onPage(page + 1)}
      >
        Next →
      </button>
    </div>
  )
}
