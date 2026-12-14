import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import '@/app/pages/LandingPage.css'

/** A real Koral screen, photographed at 2x by scripts/landing-shots.mjs (CSS size; 1280 x 800 unless cropped). */
function Screen({
  src,
  alt,
  eager = false,
  className = '',
  width = 1280,
  height = 800,
}: {
  src: string
  alt: string
  eager?: boolean
  className?: string
  width?: number
  height?: number
}) {
  // Phones get a phone-width capture of the same screen, so its text stays readable.
  return (
    <picture>
      <source media="(max-width: 860px)" srcSet={`/landing/${src}-phone.jpg`} />
      <img
        className={`lp-screen ${className}`}
        src={`/landing/${src}.jpg`}
        alt={alt}
        width={width}
        height={height}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  )
}

/** The public front page for signed-out visitors. Sign in lives at /sign-in. */
export function LandingPage() {
  return (
    <div className="lp">
      <header className="lp-bar">
        <a className="lp-brand" href="#top" aria-label="Koral, back to top">
          <img src={logoUrl} alt="" width={96} height={34} />
        </a>
        <nav className="lp-links" aria-label="On this page">
          <a href="#how">How it works</a>
          <a href="#reef">The class reef</a>
          <a href="#students">For students</a>
        </nav>
        <Link to="/sign-in" className="button button--secondary lp-signin">
          Sign in
        </Link>
      </header>

      <main id="top">
        <section className="lp-hero" aria-labelledby="lp-title">
          <h1 id="lp-title" className="lp-title">
            Turn the worksheets you already teach with into games your class wants to play.
          </h1>
          <p className="lp-lede">
            Classroom games for grades 3–7, made from your own questions, with results that show who
            needs help.
          </p>
          <div className="lp-actions">
            <Link to="/sign-in" className="button button--primary lp-cta lp-cta-hero">
              Sign in to get started
            </Link>
            <p className="lp-note">
              Students: sign in with your school Google account, then type your class code.
            </p>
          </div>

          <div className="lp-stage">
            <Screen
              eager
              src="teacher-class"
              alt="A teacher's class page in Koral: the class code, students, plays, class average and the games assigned."
              className="lp-stage-main"
            />
            <Screen
              eager
              src="student-quiz"
              width={744}
              height={387}
              alt="A student answering a fill-in-the-blank question in Koral's Quiz game, with a progress bar showing one answer so far."
              className="lp-stage-side"
            />
          </div>
          <p className="lp-caption">An example class. Names and numbers are made up.</p>
        </section>

        <section id="how" className="lp-section" aria-labelledby="lp-how">
          <h2 id="lp-how" className="lp-section-title">
            From the worksheet on your desk to results you can act on.
          </h2>

          <article className="lp-row">
            <div className="lp-copy">
              <h3>Bring the questions you already have.</h3>
              <p>
                Write questions in a builder made for speed, or start from what you have. Koral
                checks each one and tells you what it still needs.
              </p>
              <ul>
                <li>Paste rows from Google Sheets or Excel, or load a CSV.</li>
                <li>
                  Pick from 1,049 ready-made grade 3–7 questions written to the Virginia SOL, or a
                  ready SOL practice test.
                </li>
                <li>
                  Eight question types, from multiple choice and true/false to typed numbers,
                  ordering and matching, with optional pictures and explanations.
                </li>
                <li>
                  Coming soon: upload a PDF or a photo of a worksheet and Koral drafts the questions
                  for you to check.
                </li>
              </ul>
            </div>
            <figure className="lp-figure">
              <Screen
                src="teacher-builder"
                alt="Koral's question builder with four fraction questions; the first is open with three answer choices and the right one marked."
              />
            </figure>
          </article>

          <article className="lp-row lp-row--flip">
            <div className="lp-copy">
              <h3>Students play it as a game.</h3>
              <p>
                The same questions play as a quiz or one of nine arcade games. Students see what is
                due, practise what they missed, and come back for a short daily review.
              </p>
              <ul>
                <li>
                  Answers are checked on Koral's server, so the answer key never reaches a student's
                  device.
                </li>
                <li>Extra time, read-aloud and fewer choices can be set for any student.</li>
                <li>Easy-to-read letters and strong colours for students who need them.</li>
              </ul>
            </div>
            <figure className="lp-figure">
              <Screen
                src="student-home"
                alt="A student's Koral home page: today's review, class tabs, the class reef and goal, and three assigned games."
              />
            </figure>
          </article>

          <article className="lp-row">
            <div className="lp-copy">
              <h3>See who needs help, and why.</h3>
              <p>
                Every question shows how many students got it right and which wrong answers they
                chose. Pick the ones most missed, and Koral makes a short review game for just the
                students who missed them.
              </p>
              <ul>
                <li>Insights flag students with falling scores or games they haven't played.</li>
                <li>Accuracy per skill, so you can see "fractions" and not only "game 3".</li>
                <li>Download the gradebook as a spreadsheet.</li>
              </ul>
            </div>
            <figure className="lp-figure">
              <Screen
                src="teacher-results"
                alt="Results for a fractions game: each question's percent correct and common wrong answers, and a panel to make a review for two students."
              />
            </figure>
          </article>
        </section>

        <section id="reef" className="lp-band" aria-labelledby="lp-reef">
          <div className="lp-band-inner">
            <div className="lp-band-copy">
              <h2 id="lp-reef">Practice that builds something together.</h2>
              <p>
                Right answers earn coins. Students spend them on one reef the whole class shares,
                and can swim through it as an underwater world. Progress feels like a team effort,
                not a ranking.
              </p>
              <p>
                You decide whether coins, the shop and the reef are on for your class. Leaderboards
                stay off unless you turn them on.
              </p>
            </div>
            <figure className="lp-figure lp-figure--dark">
              <Screen
                src="reef-world"
                alt="An example class reef in Koral: a turtle, fish, a sandcastle, a treasure chest and coral, with a student's fish swimming among them."
              />
              <figcaption>An example class reef.</figcaption>
            </figure>
          </div>
        </section>

        <section className="lp-section lp-facts" aria-labelledby="lp-facts">
          <h2 id="lp-facts" className="lp-section-title">
            Made for real classrooms.
          </h2>
          <dl>
            <div>
              <dt>Built for grades 3–7</dt>
              <dd>Short, plain wording, big tap targets, and read-aloud on every question.</dd>
            </div>
            <div>
              <dt>Runs in the browser</dt>
              <dd>
                Nothing to install. Games are tested on a slowed-down CPU to stay smooth on modest
                laptops.
              </dd>
            </div>
            <div>
              <dt>Fair by design</dt>
              <dd>Grading, timing and coins are decided on the server, so the numbers hold up.</dd>
            </div>
            <div>
              <dt>Your class, your rules</dt>
              <dd>Lock the join code, set due dates and goals, and turn rewards on or off.</dd>
            </div>
          </dl>
        </section>

        <section id="students" className="lp-section lp-close" aria-labelledby="lp-students">
          <div className="lp-close-card">
            <div>
              <h2 id="lp-students">Have a class code?</h2>
              <p>
                Sign in with the Google account your school gave you, then type the code your
                teacher shared.
              </p>
            </div>
            <div className="lp-close-actions">
              <Link to="/sign-in" className="button button--primary lp-cta">
                Sign in
              </Link>
              <span>Teachers sign in here too.</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <img src={logoUrl} alt="Koral" width={72} height={26} />
        <p>Koral is a student capstone project. Classes shown on this page are examples.</p>
        <Link to="/privacy">Privacy</Link>
        <Link to="/sign-in">Sign in</Link>
      </footer>
    </div>
  )
}
