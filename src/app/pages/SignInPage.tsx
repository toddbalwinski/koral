import { useState } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import { OceanBackground } from '@/app/components/OceanBackground'
import { rememberPathForSignIn } from '@/app/router'
import '@/app/pages/SignInPage.css'
import { signInWithGoogle } from '@/lib/auth'

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}

export function SignInPage() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function handleClick() {
    setPending(true)
    setError(null)
    rememberPathForSignIn()
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.')
      setPending(false)
    }
  }

  return (
    <main className="sign-in">
      <OceanBackground />
      <Link to="/" className="sign-in-back">
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="M10 3 5 8l5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        About Koral
      </Link>
      <section className="sign-in-card">
        <h1 className="sign-in-logo">
          <img src={logoUrl} alt="Koral" width={1156} height={410} />
        </h1>
        <p className="sign-in-tagline">Turn worksheets into games your class will love.</p>
        <p className="sign-in-subtitle">Students sign in too, then type their class code.</p>
        <button type="button" className="google-button" onClick={handleClick} disabled={pending}>
          <GoogleIcon />
          <span>{pending ? 'Opening Google…' : 'Sign in with Google'}</span>
        </button>
        {error && (
          <p className="sign-in-error" role="alert">
            {error}
          </p>
        )}
        <p className="sign-in-privacy">
          <Link to="/privacy">What Koral keeps about you</Link>
        </p>
      </section>
    </main>
  )
}
