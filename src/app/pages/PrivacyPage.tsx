import logoUrl from '@/app/assets/koral-logo.svg'
import { Link } from '@/app/components/Link'
import '@/app/pages/PrivacyPage.css'

/** What Koral keeps about students and teachers, in plain words (context/privacy.md is the full record). */
export function PrivacyPage() {
  return (
    <div className="privacy">
      <header className="privacy-bar">
        <Link to="/" className="privacy-brand" aria-label="Koral home">
          <img src={logoUrl} alt="" width={96} height={34} />
        </Link>
      </header>
      <main className="privacy-body">
        <h1>Privacy</h1>
        <p className="privacy-lead">
          Koral is a student capstone project. This page says what it keeps about students and
          teachers, who can see it, and how to delete it. It has not been reviewed by a school or
          district yet: before using Koral with a class, check with yours.
        </p>

        <h2>What Koral keeps</h2>
        <ul>
          <li>
            Your name and email address, from the Google account you sign in with. A teacher can
            change how a student's name is shown.
          </li>
          <li>The classes a student joined, and supports a teacher sets (like extra time).</li>
          <li>Games played: answers, scores, and how long each question took.</li>
          <li>Coins, shop items, your fish, and what you built on the class reef.</li>
          <li>Error reports (the message, the page and the browser) so we can fix problems.</li>
          <li>A teacher's games and saved questions.</li>
        </ul>

        <h2>Who can see it</h2>
        <ul>
          <li>Students see their own results. Their teachers see results for their classes.</li>
          <li>
            Classmates see only a short name, like "Maya C.", on the leaderboard and the reef. A
            teacher can hide a name that isn't right.
          </li>
          <li>
            Two members of the project team are admins: they can see and change every class and
            account to help fix problems, and everything they do is recorded.
          </li>
        </ul>

        <h2>What Koral doesn't do</h2>
        <ul>
          <li>No ads, no analytics or tracking, and nothing is sold or shared for marketing.</li>
          <li>
            Sign-in goes through Google, and the data is stored with Supabase, the database service
            Koral runs on. Nothing else is loaded from other companies: fonts and sounds are part of
            the app. The browser remembers a few settings on this device, like sound and the reading
            font.
          </li>
        </ul>

        <h2>Worksheets and AI</h2>
        <p>
          When a teacher turns a worksheet into questions, the file is sent to an AI service (such
          as Google Gemini or Anthropic's Claude) to draft them. No student data is sent with it,
          and Koral doesn't keep the file. Free AI services may use what they receive to improve
          their products, so upload blank worksheets, never ones with students' names or work.
        </p>

        <h2>How long</h2>
        <p>
          Error reports are deleted after 90 days, and question timings 30 days after a game. Scores
          and answers stay while the account exists, because they are the teacher's gradebook.
        </p>

        <h2>Deleting</h2>
        <ul>
          <li>
            Anyone can delete their own account in Settings. Everything they have goes with it.
          </li>
          <li>
            A teacher can delete a student's data for their class from the class roster. If the
            student is in no other class, their whole account is deleted.
          </li>
          <li>
            Deleting a teacher's account deletes their classes, games and results. Students keep
            their own accounts.
          </li>
        </ul>

        <h2>Questions</h2>
        <p>Students and families: ask your teacher, who can see and delete your data in Koral.</p>
        <p className="privacy-updated muted">Last updated December 14, 2026.</p>
      </main>
    </div>
  )
}
