import { useEffect, useState } from 'react'
import { StatusScreen } from '@/app/components/StatusScreen'
import { useAsync } from '@/app/hooks/useAsync'
import { useSession } from '@/app/hooks/useSession'
import { navigate, takePathAfterSignIn } from '@/app/router'
import { RoleChoicePage } from '@/app/pages/RoleChoicePage'
import { SignInPage } from '@/app/pages/SignInPage'
import { StudentHome } from '@/app/pages/StudentHome'
import { TeacherDashboard } from '@/app/pages/TeacherDashboard'
import '@/app/styles/app.css'
import { signOut } from '@/lib/auth'
import { errorMessage } from '@/lib/errors'
import { getProfile } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'

function SignedInApp({ userId }: { userId: string }) {
  // Back to the link a signed-out visitor opened, once they've signed in.
  useEffect(() => {
    const path = takePathAfterSignIn()
    if (path) navigate(path, { replace: true })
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
  if (profile.role === 'teacher') return <TeacherDashboard profile={profile} />
  return <StudentHome profile={profile} />
}

export function App() {
  const session = useSession()

  if (session === undefined) return <StatusScreen message="Loading…" />
  if (!session) return <SignInPage />
  // Keyed so switching accounts resets all signed-in state.
  return <SignedInApp key={session.user.id} userId={session.user.id} />
}
