import { useState } from 'react'
import logoUrl from '@/app/assets/koral-logo.svg'
import { GameShelf } from '@/app/components/GameCover'
import { Link } from '@/app/components/Link'
import { ClassDetail } from '@/app/components/teacher/ClassDetail'
import type { Tab } from '@/app/components/teacher/ClassDetail'
import { NewClassForm } from '@/app/components/teacher/NewClassForm'
import { Tour } from '@/app/components/Tour'
import { WorksheetJobToast } from '@/app/components/teacher/WorksheetJobToast'
import { TEACHER_TOUR } from '@/app/components/tourSteps'
import { useAsync } from '@/app/hooks/useAsync'
import { useTour } from '@/app/hooks/useTour'
import { TeacherHome } from '@/app/pages/TeacherHome'
import { TeacherSettings } from '@/app/pages/TeacherSettings'
import { navigate, usePath } from '@/app/router'
import { signOut } from '@/lib/auth'
import { listClasses } from '@/lib/classes'
import type { ClassRow } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import type { Profile } from '@/lib/profiles'

const TABS: readonly string[] = ['games', 'students', 'insights', 'reef', 'settings']

export function TeacherDashboard({
  profile,
  isAdmin,
  onProfileChange,
}: {
  profile: Profile
  isAdmin: boolean
  onProfileChange: (profile: Profile) => void
}) {
  const classes = useAsync(listClasses, [])
  // /, /settings, or /classes/<class>[/students | /insights | /reef | /settings | /games/<game>/results].
  const [, section, routeClassId, ...view] = usePath().split('/')
  const [creating, setCreating] = useState(false)
  // Phone only: the sidebar folds into a top bar whose menu opens it as a sheet.
  const [navOpen, setNavOpen] = useState(false)
  // First visit with a class: the walkthrough opens once (Settings -> Take the tour replays it).
  const tour = useTour('teacher', profile, (classes.data?.length ?? 0) > 0)

  const list = classes.data ?? []
  const selected = section === 'classes' ? list.find((c) => c.id === routeClassId) : undefined
  const atHome = !selected && section !== 'settings'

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
  } else if (section === 'settings') {
    main = (
      <TeacherSettings
        profile={profile}
        classCount={list.length}
        onProfileChange={onProfileChange}
        onTour={() => {
          // The tour points at a class page, so start it there.
          navigate(list[0] ? `/classes/${list[0].id}` : '/')
          tour.start()
        }}
      />
    )
  } else if (list.length === 0) {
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
              <li>Make a game: pick questions, then one of ten games to play them in.</li>
              <li>Students sign in, type the code, and the game is on their home.</li>
            </ol>
            <GameShelf />
          </section>
        </div>
      </div>
    )
  } else if (!selected) {
    main = (
      <TeacherHome
        firstName={profile.display_name.split(' ')[0] || 'there'}
        classes={list}
        onNewClass={() => {
          setCreating(true)
          setNavOpen(true)
        }}
      />
    )
  } else {
    main = (
      <ClassDetail
        key={selected.id}
        classRow={selected}
        tab={TABS.includes(view[0]) ? (view[0] as Tab) : 'games'}
        studentId={view[0] === 'students' ? (view[1] ?? null) : null}
        resultsGameId={view[0] === 'games' && view[2] === 'results' ? view[1] : null}
        exploreReef={view[0] === 'reef' && view[1] === 'explore'}
        onClassChanged={classes.reload}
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
            {navOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        <div className="sidebar-body">
          <Link
            to="/"
            className="class-list-item sidebar-home"
            aria-current={atHome ? 'page' : undefined}
            onClick={() => setNavOpen(false)}
          >
            Home
          </Link>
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
            <nav className="sidebar-links" aria-label="Account" data-tour="account">
              <Link
                to="/settings"
                aria-current={section === 'settings' ? 'page' : undefined}
                onClick={() => setNavOpen(false)}
              >
                Settings
              </Link>
              {isAdmin && <Link to="/admin">Admin</Link>}
              <button type="button" onClick={() => void signOut()}>
                Sign out
              </button>
            </nav>
          </div>
        </div>
      </aside>
      <main className="canvas">{main}</main>
      {tour.touring && <Tour id="teacher" steps={TEACHER_TOUR} onClose={tour.end} />}
      <WorksheetJobToast />
    </div>
  )
}
