import { lazy, Suspense, useEffect, useState } from 'react'
import { StatusScreen } from '@/app/components/StatusScreen'
import { useAsync } from '@/app/hooks/useAsync'
import { useSession } from '@/app/hooks/useSession'
import { navigate, takePathAfterSignIn, usePath } from '@/app/router'
import { RoleChoicePage } from '@/app/pages/RoleChoicePage'
import '@/app/styles/app.css'
import { ViewAsBar } from '@/app/components/ViewAsBar'
import { signOut } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { getProfile, isAdmin } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'
import { viewingAs } from '@/lib/viewAs'

// Each kind of visitor downloads only their own pages: a student never loads the teacher tools
// (question builder, insights), and nobody signed in loads the landing page.
const LandingPage = lazy(() =>
  import('@/app/pages/LandingPage').then((m) => ({ default: m.LandingPage })),
)
const PrivacyPage = lazy(() =>
  import('@/app/pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
)
const SignInPage = lazy(() =>
  import('@/app/pages/SignInPage').then((m) => ({ default: m.SignInPage })),
)
const StudentHome = lazy(() =>
  import('@/app/pages/StudentHome').then((m) => ({ default: m.StudentHome })),
)
const AdminPage = lazy(() =>
  import('@/app/pages/AdminPage').then((m) => ({ default: m.AdminPage })),
)
const TeacherDashboard = lazy(() =>
  import('@/app/pages/TeacherDashboard').then((m) => ({ default: m.TeacherDashboard })),
)

function SignedInApp({ userId }: { userId: string }) {
  const path = usePath()
  // Back to the link a signed-out visitor opened, once they've signed in.
  useEffect(() => {
    const path = takePathAfterSignIn()
    if (path) navigate(path, { replace: true })
    else if (location.pathname === '/sign-in') navigate('/', { replace: true })
  }, [])

  const loaded = useAsync(() => getProfile(userId), [userId])
  // Koral's own team get a link to the admin page. Not while viewing as someone, who isn't one.
  const adminCheck = useAsync(() => (viewingAs() ? Promise.resolve(false) : isAdmin()), [userId])
  const admin = adminCheck.data ?? false
  const [chosen, setChosen] = useState<Profile | null>(null)
  const profile = chosen ?? loaded.data

  if (loaded.loading || (path === '/admin' && adminCheck.loading))
    return <StatusScreen message="Loading…" />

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

  if (admin && path === '/admin') {
    return (
      <Suspense fallback={<StatusScreen message="Loading…" />}>
        <AdminPage profile={profile} onProfileChange={setChosen} />
      </Suspense>
    )
  }
  if (!profile.role) return <RoleChoicePage onChosen={setChosen} isAdmin={admin} />
  return (
    <Suspense fallback={<StatusScreen message="Loading…" />}>
      {profile.role === 'teacher' ? (
        <TeacherDashboard profile={profile} isAdmin={admin} onProfileChange={setChosen} />
      ) : (
        <StudentHome profile={profile} isAdmin={admin} onProfileChange={setChosen} />
      )}
    </Suspense>
  )
}

export function App() {
  const session = useSession()
  const path = usePath()

  if (session === undefined) return <StatusScreen message="Loading…" />
  // Public, signed in or out.
  if (path === '/privacy') {
    return (
      <Suspense fallback={<StatusScreen message="Loading…" />}>
        <PrivacyPage />
      </Suspense>
    )
  }
  // Signed out: the front page at /, the sign-in card everywhere else (deep links come back after).
  if (!session) {
    return (
      <Suspense fallback={<StatusScreen message="Loading…" />}>
        {path === '/' ? <LandingPage /> : <SignInPage />}
      </Suspense>
    )
  }
  // Keyed so switching accounts resets all signed-in state.
  const viewed = viewingAs()
  const userId = viewed?.id ?? session.user.id
  return (
    <>
      {viewed && <ViewAsBar person={viewed} />}
      <SignedInApp key={userId} userId={userId} />
    </>
  )
}
