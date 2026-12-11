import { useCallback, useState } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'
import { GameShelf } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { ClassDetail } from '@/app/components/teacher/ClassDetail'
import { InviteTeacherDialog } from '@/app/components/teacher/InviteTeacherDialog'
import { NewClassForm } from '@/app/components/teacher/NewClassForm'
import { Tour } from '@/app/components/Tour'
import { WorksheetJobToast } from '@/app/components/teacher/WorksheetJobToast'
import { TEACHER_TOUR } from '@/app/components/tourSteps'
import { useAsync } from '@/app/hooks/useAsync'
import { navigate, usePath } from '@/app/router'
import { signOut } from '@/lib/auth'
import { listClasses } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { deleteMyAccount } from '@/lib/profiles'
import type { Profile } from '@/lib/profiles'
import { tourSeen } from '@/lib/tour'

export function TeacherDashboard({ profile }: { profile: Profile }) {
  const classes = useAsync(listClasses, [])
  // /classes/<class>[/students | /games/<game>/results]: the class, tab, and open results.
  const [, section, routeClassId, ...view] = usePath().split('/')
  const [creating, setCreating] = useState(false)
  const [inviting, setInviting] = useState(false)
  // Phone only: the sidebar folds into a top bar whose menu opens it as a sheet.
  const [navOpen, setNavOpen] = useState(false)
  // First visit with a class: the walkthrough opens once (Account -> Take the tour replays it).
  const [tourAsked, setTouring] = useState(false)
  const [tourClosed, setTourClosed] = useState(false)
  const endTour = useCallback(() => {
    setTouring(false)
    setTourClosed(true)
  }, [])
  const touring =
    tourAsked || ((classes.data?.length ?? 0) > 0 && !tourClosed && !tourSeen('teacher'))

  function handleDeleteAccount() {
    const typed = window.prompt(
      'Deleting your account deletes your classes, games, question sets and every student result ' +
        'in them. Students keep their own accounts. This cannot be undone.\n\nType DELETE to confirm.',
    )
    if (typed?.trim() !== 'DELETE') return
    deleteMyAccount()
      .then(() => signOut())
      .catch((err: unknown) =>
        window.alert(`We couldn't delete your account: ${errorMessage(err)}`),
      )
  }

  const list = classes.data ?? []
  const selected = (section === 'classes' && list.find((c) => c.id === routeClassId)) || list[0]

  function handleCreated(created: ClassRow) {
    setCreating(false)
    setNavOpen(false)
    navigate(`/classes/${created.id}`)
    classes.reload()
  }

  let main
  if (classes.error) {
    main = (
      <div className="column">
        <h1 className="page-title">Your classes</h1>
        <p className="form-error" role="alert">
          {errorMessage(classes.error)}
        </p>
        <button type="button" className="button button--secondary" onClick={classes.reload}>
          Try again
        </button>
      </div>
    )
  } else if (classes.loading) {
    main = (
      <div className="column">
        <h1 className="page-title">Your classes</h1>
        <p className="muted">Loading your classes…</p>
      </div>
    )
  } else if (!selected) {
    main = (
      <div className="column">
        <header className="title-row">
          <h1 className="greeting">Make your first class</h1>
          <p className="lede">
            You'll get a six-letter code. Students type it in to join, then play the games you make.
          </p>
        </header>
        <div className="first-run">
          <NewClassForm onCreated={handleCreated} />
          <section className="panel-tonal first-run-steps" aria-labelledby="steps-title">
            <h2 className="section-title" id="steps-title">
              How it works
            </h2>
            <ol>
              <li>Make a class. Koral gives it a six-letter code.</li>
              <li>Make a game: pick questions, then one of four games to play them in.</li>
              <li>Students sign in, type the code, and the game is on their home.</li>
            </ol>
            <GameShelf />
          </section>
        </div>
      </div>
    )
  } else {
    main = (
      <ClassDetail
        key={selected.id}
        classRow={selected}
        tab={view[0] === 'students' || view[0] === 'insights' ? view[0] : 'games'}
        studentId={view[0] === 'students' ? (view[1] ?? null) : null}
        resultsGameId={view[0] === 'games' && view[2] === 'results' ? view[1] : null}
      />
    )
  }

  return (
    <div className="shell">
      <aside className={navOpen ? 'sidebar sidebar--open' : 'sidebar'} aria-label="Your classes">
        <div className="sidebar-top">
          <img src={logoUrl} alt="Koral" className="sidebar-logo" width={96} height={34} />
          <button
            type="button"
            className="button button--ghost button--small sidebar-menu"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(!navOpen)}
          >
            {navOpen ? 'Close' : 'Classes'}
          </button>
        </div>

        <div className="sidebar-body">
          <p className="sidebar-label">Classes</p>
          <ul className="class-list" data-tour="classes">
            {list.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/classes/${c.id}`}
                  className="class-list-item"
                  aria-current={c.id === selected?.id ? 'page' : undefined}
                  onClick={() => setNavOpen(false)}
                >
                  <span className="class-list-name">{c.name}</span>
                  <span className="class-list-grade">Grade {c.grade_level}</span>
                </Link>
              </li>
            ))}
          </ul>
          {list.length > 0 &&
            (creating ? (
              <NewClassForm onCreated={handleCreated} onCancel={() => setCreating(false)} />
            ) : (
              <button
                type="button"
                className="button button--ghost button--small sidebar-add"
                onClick={() => setCreating(true)}
              >
                + New class
              </button>
            ))}

          <div className="sidebar-user">
            <span className="sidebar-user-name">{profile.display_name}</span>
            <span className="muted">Teacher</span>
            <details className="menu menu--up" data-tour="account">
              <summary className="button button--ghost button--small">Account</summary>
              <div className="menu-list">
                <button
                  type="button"
                  onClick={(e) => {
                    // Focus the menu button first: the tour hands focus back to it when it ends.
                    const menu = e.currentTarget.closest('details')
                    menu?.querySelector('summary')?.focus()
                    menu?.removeAttribute('open')
                    setTouring(true)
                  }}
                >
                  Take the tour
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.closest('details')?.removeAttribute('open')
                    setInviting(true)
                  }}
                >
                  Invite a teacher
                </button>
                <button type="button" onClick={() => void signOut()}>
                  Sign out
                </button>
                <button type="button" className="menu-danger" onClick={handleDeleteAccount}>
                  Delete my account
                </button>
              </div>
            </details>
          </div>
        </div>
      </aside>
      <main className="canvas">{main}</main>
      {touring && <Tour id="teacher" steps={TEACHER_TOUR} onClose={endTour} />}
      <WorksheetJobToast />
      {inviting && <InviteTeacherDialog onClose={() => setInviting(false)} />}
    </div>
  )
}
