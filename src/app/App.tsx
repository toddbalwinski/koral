import { lazy, Suspense, useEffect, useState } from 'react'
import { StatusScreen } from '@/app/components/StatusScreen'
import { useAsync } from '@/app/hooks/useAsync'
import { useSession } from '@/app/hooks/useSession'
import { navigate, takePathAfterSignIn, usePath } from '@/app/router'
import { RoleChoicePage } from '@/app/pages/RoleChoicePage'
import '@/app/styles/app.css'
import { signOut } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { getProfile } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'

// Each kind of visitor downloads only their own pages: a student never loads the teacher tools
// (question builder, insights), and nobody signed in loads the landing page.
const LandingPage = lazy(() =>
  import('@/app/pages/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const SignInPage = lazy(() =>
  import('@/app/pages/SignInPage').then((m) => ({ default: m.SignInPage })),
)
const StudentHome = lazy(() =>
  import('@/app/pages/StudentHome').then((m) => ({ default: m.StudentHome })),
)
const TeacherDashboard = lazy(() =>
  import('@/app/pages/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })),
)

function SignedInApp({ userId }: { userId: string }) {
  // Back to the link a signed-out visitor opened, once they've signed in.
  useEffect(() => {
    const path = takePathAfterSignIn()
    if (path) navigate(path, { replace: true })
    else if (location.pathname === '/sign-in') navigate('/', { replace: true })
  }, [])

  const loaded = useAsync(() => getProfile(userId), [userId])
  const [chosen, setChosen] = useState<Profile | null>(null)
  const profile = chosen ?? loaded.data

  if (loaded.loading) return <StatusScreen message="Loading…" />

  if (loaded.error || !profile) {
    return (
      <StatusScreen
        message={
          loaded.error
            ? `We couldn't load your account: ${errorMessage(loaded.error)}`
            : "We couldn't find your account."
        }
      >
        <div className="button-row">
          <button type="button" className="button button--primary" onClick={loaded.reload}>
            Try again
          </button>
          <button type="button" className="button button--ghost" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </StatusScreen>
    )
  }

  if (!profile.role) return <RoleChoicePage onChosen={setChosen} />
  return (
    <Suspense fallback={<StatusScreen message="Loading…" />}>
      {profile.role === 'teacher' ? (
        <TeacherDashboard profile={profile} />
      ) : (
        <StudentHome profile={profile} onProfileChange={setChosen} />
      )}
    </Suspense>
  )
}

export function App() {
  const session = useSession()
  const path = usePath()

  if (session === undefined) return <StatusScreen message="Loading…" />
  // Signed out: the front page at /, the sign-in card everywhere else (deep links come back after).
  if (!session) {
    return (
      <Suspense fallback={<StatusScreen message="Loading…" />}>
        {path === '/' ? <LandingPage /> : <SignInPage />}
      </Suspense>
    )
  }
  // Keyed so switching accounts resets all signed-in state.
  return <SignedInApp key={session.user.id} userId={session.user.id} />
}
