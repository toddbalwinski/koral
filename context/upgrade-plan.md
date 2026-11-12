# Upgrade plan (2026-11-12)

From a review of the product through a teacher's and a student's eyes, compared with Kahoot, Blooket,
Gimkit, Quizizz/Wayground, Prodigy, IXL, Quizlet and Classcraft. Each chunk ships as its own PR, in order.

**Decided against for now:** short names ("First L.") everywhere (full names are fine; two Jake L.'s would
clash); limiting who can become a teacher (no clients yet; revisit before schools); guest or nickname join
(Google sign-in only); a family view.

## Chunk 1: class safety and fairness (done, `class-safety`)

- [x] **Join code: refresh and lock (teacher-controlled, never automatic).** "New code" replaces the code after a
      confirmation (the old one stops working; teachers usually post the code once in Google Classroom, so it only
      changes when they choose). "Close joining" stops new students without changing the code; students see "This
      class isn't taking new students". New: `classes.join_locked`, `refresh_join_code(class)`, `join_class` checks.
- [x] **Server-side timer.** The server records when each answer arrives and refuses to trust a reported time that
      is impossibly fast or an answer that arrives long after the time limit (counts as timed out). Points use the
      server-checked time.
- [x] **Absent students don't hold back the class reef.** Unlocks average over students active in the last 14 days
      (a play, or joined recently), not every member. The reef shows "averaged over N active students".

## Chunk 2: close the teaching loop (done, `teaching-loop`)

- [x] **"Practice these" for a group.** From Results or Insights: pick the questions most students missed and the
      students who missed them, and assign them a short review game (Quiz) with a due date. Games can now be
      assigned to some students instead of the whole class.
- [x] **Accommodations per student**: extra time (x1.5 or x2), read-aloud always on, fewer choices (one wrong choice
      removed on the server). Set on the roster; applied in every game.
- [x] **Skills view (#6)**: questions carry a topic (bank questions already do); Insights and student profiles show
      accuracy per topic ("Fractions 62%").

## Chunk 3: learning that earns (student motivation) (done, `learning-rewards`)

- [x] **Daily review**: up to 5 questions the student missed before, spaced out (1, 3, 7, 14 days after a miss),
      earning a few coins each, so there is always something worth doing and the reef keeps growing.
- [x] **Streaks and badges (#22)**: days in a row with a review or a play; a first set of badges for effort and mastery.
- [x] **Class reef goal**: the teacher sets a goal ("3 stars average by Friday: extra recess") with a progress bar on
      student home. **Cheers** on classmates' buildings (one per building per day, no chat).

## Chunk 4: access and resilience

- [ ] **Reading and contrast options**: a dyslexia-friendly font and a high-contrast mode, remembered per device.
- [ ] **Flaky Wi-Fi**: answers wait in a queue on the device and retry until the server has them, instead of "tap again".

## Chunk 5: worksheet to questions (the product's headline promise, #3)

- [ ] Upload a worksheet (PDF, photo or pasted text); an edge function asks Claude to draft questions; the teacher
      reviews them in the question builder. Needs an Anthropic API key stored as a Supabase edge function secret.

## Later

- **Live hosted mode** (#39): a projector screen, everyone playing the same question together, teacher-paced.
- **Adaptive difficulty**: questions get easier or harder per student.
- **Google Classroom roster import** and co-teachers (#35-36). **Spanish** interface and read-aloud.
