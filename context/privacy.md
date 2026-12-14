# Student data: what Koral keeps, for how long, and how it's deleted

Groundwork for the privacy / COPPA review (known-issues, Open decisions). Not legal advice: a school or district
still needs to review it, and parental consent is still an open question.

The public version for families and teachers is the `/privacy` page (`src/app/pages/PrivacyPage.tsx`); change it
with this file. It has no contact address yet: it sends questions to the teacher.

## What is stored

| Data                                                                              | Where                                                                              | Who can see it                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Name (from the Google account, or set by the teacher)                             | `profiles.display_name`                                                            | The student and their teachers. Classmates see only "First L." (or "A classmate" when flagged), through `classmate_name()` in the leaderboard, reef and reef world |
| Their own folders, pins and archived games                                        | `student_folders`, `student_game_marks`                                            | Only the student                                                                                                                                                   |
| Classes joined, supports (extra time, read-aloud)                                 | `class_members`                                                                    | The student's teacher                                                                                                                                              |
| Plays, answers, timing, reviews                                                   | `play_sessions`, `play_answers`, `play_question_starts`, `review_items`            | The student and their teacher                                                                                                                                      |
| Coins, shop items, fish, reef builds and cheers                                   | `coin_ledger`, `student_cosmetics`, `student_avatars`, `reef_items`, `reef_cheers` | The student; the class sees reef builds with the short name                                                                                                        |
| A teacher's saved questions (no student data)                                     | `teacher_questions`                                                                | The teacher; every teacher when they share one; never students                                                                                                     |
| Teacher invites: who made a code, who used it, when; wrong-code tries (time only) | `teacher_invites`, `invite_attempts`                                               | The teacher who made the invite; nobody reads the tries through the app. Both go when either account is deleted (the used-by link is cleared)                      |
| What admins did (who, what, to which person or class, when)                       | `admin_log`                                                                        | Koral's admins                                                                                                                                                     |
| Error reports (message, page, browser)                                            | `client_errors`                                                                    | Nobody through the app; project owners in the SQL editor                                                                                                           |

**Admins.** The accounts in the `admins` table (two of the team; changed only by a migration or in the SQL editor) can
see and change every class and person on the admin page, emails included, and open the app as any teacher or student.
Every change and every view is recorded in `admin_log`. Viewing a student is read-only. Before real classroom use a
school should be told who these people are.

No third-party analytics, ads or font servers: fonts are bundled, and the Content-Security-Policy allows only the
app itself and Supabase.

Worksheet import sends the teacher's PDF and its text from the `draft-questions` edge function (never the browser)
to the first AI provider that answers: Google Gemini, Groq, OpenRouter, Cerebras or Anthropic (Claude), whichever
have keys. Nothing is stored by Koral and no student data is sent, but a worksheet itself could contain names, and
free tiers may use what they're sent to improve their products: the upload screen asks for blank worksheets, and
student-identifying material belongs only on paid tiers. The `ai_calls` log (provider, model, outcome, timing,
token counts; no teacher id, no worksheet text) is purged after 180 days. See [worksheet-import.md](worksheet-import.md).

## How long

`purge_old_data()` runs daily (pg_cron on Supabase): error reports after 90 days, question timings 30 days after a
play ends, worksheet draft records after 30 days, the admin log after a year. Wrong join codes are kept for a day. Plays and scores are kept
while the account exists, because they are the teacher's gradebook.

## Deleting

- **A teacher, for one student** (roster, More -> Delete their data): removes the student from the class and
  deletes their plays, answers and reviews in it; their reef builds stay without a name. If the student is in no
  other class, the whole account is deleted (`delete_student_data()`).
- **A teacher, their own account** (Settings -> Delete my account, after typing a phrase): deletes their classes, games, question
  sets and every result in them (`delete_my_account()`). Students keep their accounts.
- **A student, their own account** (the same place): deletes their plays, coins, fish and everything else they have.
- **An admin, anyone's account** except another admin's (Admin -> People). The log keeps no name of a deleted person.
- Deleting an account deletes the `auth.users` row; every table cascades from it.

## Names

Teachers can rename a student (the student can't change it back) or flag a name (hidden from classmates; the
student is asked to choose another). A name is 1-40 letters after a change.
