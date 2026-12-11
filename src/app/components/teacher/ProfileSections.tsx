import { ColumnChart } from '@/app/components/teacher/ColumnChart'
import { SkillsTable } from '@/app/components/teacher/SkillsTable'
import type { StudentProfileData } from '@/app/hooks/useStudentProfile'
import { formatShortDate } from '@/lib/dates'
import { errorMessage } from '@/lib/errors'
import { playPercent } from '@/lib/results'

// The student profile's sections below the games table.

/** The last 12 scores as columns, oldest first. */
export function ScoresSection({ data, name }: { data: StudentProfileData; name: string }) {
  const { recent, games } = data
  return (
    <section className="insight-block" aria-labelledby="scores-title">
      <h3 className="section-title" id="scores-title">
        Scores over time
      </h3>
      <ColumnChart
        label={`${name}'s scores, oldest first`}
        columns={recent.map((p) => {
          const game = games.find((g) => g.id === p.game_instance_id)
          return {
            label: formatShortDate(p.completed_at),
            value: playPercent(p),
            detail: `${game?.title ?? 'A game'}, ${formatShortDate(p.completed_at)}: ${p.score} of ${p.total}`,
          }
        })}
      />
    </section>
  )
}

/** Practice rounds from home: kept out of scores, shown apart. */
export function PracticeSection({ data }: { data: StudentProfileData }) {
  const { practice, ownPractice, games } = data
  return (
    <section className="insight-block" aria-labelledby="practice-title">
      <h3 className="section-title" id="practice-title">
        Practice at home
      </h3>
      {practice.error ? (
        <p className="form-error" role="alert">
          Couldn't load practice rounds: {errorMessage(practice.error)}
        </p>
      ) : practice.loading ? (
        <p className="muted">Loading practice…</p>
      ) : ownPractice.length === 0 ? (
        <p className="empty-state">
          No practice rounds yet. After a game, students can practice the questions they missed.
        </p>
      ) : (
        <>
          <p className="insight-finding">
            {ownPractice.length} practice {ownPractice.length === 1 ? 'round' : 'rounds'},{' '}
            {ownPractice.reduce((n, p) => n + p.score, 0)} of{' '}
            {ownPractice.reduce((n, p) => n + p.total, 0)} questions right. Not counted in scores.
          </p>
          <ul className="work-list">
            {ownPractice.slice(0, 8).map((p) => (
              <li key={p.id} className="work-row">
                <p className="work-prompt">
                  {games.find((g) => g.id === p.game_instance_id)?.title ?? 'A game'}
                </p>
                <p className="muted">
                  {formatShortDate(p.completed_at)} · {p.score} of {p.total} right
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/** The questions they miss most, with the wrong answers they gave. */
export function WorkSection({ data }: { data: StudentProfileData }) {
  const { answers, toWorkOn, own } = data
  return (
    <section className="insight-block" aria-labelledby="work-title">
      <h3 className="section-title" id="work-title">
        Questions to work on
      </h3>
      {answers.error ? (
        <p className="form-error" role="alert">
          Couldn't load answers: {errorMessage(answers.error)}
        </p>
      ) : answers.loading ? (
        <p className="muted">Loading answers…</p>
      ) : toWorkOn.length === 0 ? (
        <p className="empty-state">
          {own.length === 0
            ? 'Nothing yet: questions show here once they play.'
            : 'Nothing to work on: every question answered so far was right.'}
        </p>
      ) : (
        <ul className="work-list">
          {toWorkOn.slice(0, 8).map((r) => (
            <li key={r.question.id} className="work-row">
              <p className="work-prompt">{r.question.prompt}</p>
              <p className="muted">
                {r.gameTitle} · {r.right} of {r.answered} right
                {r.wrong.length > 0 &&
                  ` · Answered ${r.wrong
                    .map((w) => (w.count > 1 ? `${w.answer} (${w.count}×)` : w.answer))
                    .join(', ')}`}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Their skills, weakest first, and questions they always get right. */
export function StrengthsSection({ data }: { data: StudentProfileData }) {
  const { skills, strengths } = data
  return (
    <>
      {skills.length > 0 && (
        <section className="insight-block" aria-labelledby="skills-title">
          <h3 className="section-title" id="skills-title">
            Skills
          </h3>
          <SkillsTable rows={skills} caption="Their answers by skill, weakest first." />
        </section>
      )}

      {strengths.length > 0 && (
        <section className="insight-block" aria-labelledby="strengths-title">
          <h3 className="section-title" id="strengths-title">
            Strengths
          </h3>
          <p className="muted">Right every time, answered twice or more:</p>
          <ul className="strength-list">
            {strengths.slice(0, 12).map((r) => (
              <li key={r.question.id}>{r.question.prompt}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
