import { useState } from 'react'
import type { ClassStudent } from '@/lib/classes'
import { errorMessage } from '@/lib/errors'
import { createClassGame } from '@/lib/games'
import type { ClassGame, FinishedPlay } from '@/lib/games'
import { DEFAULT_GAME_SETTINGS } from '@/lib/gameSettings'
import { createQuestionSet } from '@/lib/questionSets'
import { reviewQuestionIds, studentsWhoMissed } from '@/lib/results'
import type { PlayAnswer, QuestionAccuracy } from '@/lib/results'
import type { QuestionSet } from '@/lib/types'

/** End of the day, three days from now: a review is due soon but not tonight. */
function dueInThreeDays(now = new Date()): string {
  const due = new Date(now)
  due.setDate(due.getDate() + 3)
  due.setHours(23, 59, 0, 0)
  return due.toISOString()
}

/**
 * Closes the loop from Results: pick the questions the class missed most, see who missed them, and
 * give just those students a short review game (Quiz, answers shown, no timer, due in 3 days).
 */
export function ReviewMaker({
  game,
  questionSet,
  accuracy,
  bestPlays,
  answers,
  students,
  onMade,
}: {
  game: ClassGame
  questionSet: QuestionSet
  accuracy: QuestionAccuracy[]
  bestPlays: FinishedPlay[]
  answers: PlayAnswer[]
  students: ClassStudent[]
  onMade: () => void
}) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(reviewQuestionIds(accuracy)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [made, setMade] = useState<string | null>(null)

  const answered = accuracy.filter((row) => row.percent !== null)
  if (answered.length === 0) return null
  const who = studentsWhoMissed(bestPlays, answers, [...picked])
  const names = students.filter((s) => who.includes(s.studentId)).map((s) => s.displayName)

  async function make() {
    setBusy(true)
    setError(null)
    try {
      const title = `Review: ${game.title}`.slice(0, 120)
      const review: QuestionSet = {
        ...questionSet,
        title,
        questions: questionSet.questions.filter((q) => picked.has(q.id)),
      }
      const contentId = await createQuestionSet(review)
      await createClassGame({
        classId: game.class_id,
        contentId,
        title,
        template: 'quiz',
        revealAnswers: true,
        settings: { ...DEFAULT_GAME_SETTINGS, lives: null },
        dueAt: dueInThreeDays(),
        studentIds: who,
      })
      setMade(
        `"${title}" is ready for ${who.length} ${who.length === 1 ? 'student' : 'students'}. It's in your games list.`,
      )
      onMade()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card review-maker" aria-labelledby={`review-${game.id}`}>
      <h4 id={`review-${game.id}`}>Review what they missed</h4>
      <p className="muted">
        Pick questions; the students who got any of them wrong on their best play get a short review
        game (Quiz, answers shown, no timer, due in 3 days). Nobody else sees it.
      </p>
      <fieldset className="review-questions">
        <legend className="visually-hidden">Questions to review</legend>
        {answered.map((row) => (
          <label key={row.question.id}>
            <input
              type="checkbox"
              checked={picked.has(row.question.id)}
              onChange={(e) => {
                const next = new Set(picked)
                if (e.target.checked) next.add(row.question.id)
                else next.delete(row.question.id)
                setPicked(next)
              }}
            />{' '}
            Q{row.index + 1}: {row.question.prompt}{' '}
            <span className="muted num">({row.percent}% right)</span>
          </label>
        ))}
      </fieldset>
      <p>
        {picked.size === 0
          ? 'Pick at least one question.'
          : who.length === 0
            ? 'Everyone got these right on their best play.'
            : `For ${names.join(', ')}.`}
      </p>
      <button
        type="button"
        className="button button--primary button--small"
        disabled={busy || picked.size === 0 || who.length === 0}
        onClick={() => void make()}
      >
        Make a review for {who.length} {who.length === 1 ? 'student' : 'students'}
      </button>
      {made && (
        <p className="success" role="status">
          {made}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
