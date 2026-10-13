import type { ReactNode } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'

/** Centered full-page message for loading and error states. */
export function StatusScreen({ message, children }: { message: string; children?: ReactNode }) {
  return (
    <main className="status-screen">
      <img src={logoUrl} alt="Koral" width={226} height={80} />
      <p>{message}</p>
      {children}
    </main>
  )
}
