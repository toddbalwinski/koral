import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const { skillAccuracy, studentQuestions, studentsNeedingHelp, weeklyProgress, wrongAnswers } =
  await import('@/lib/insights')
import type { FinishedPlay } from '@/lib/games'
import type { PlayAnswer } from '@/lib/results'
import type { Question } from '@/lib/types'

const now = new Date('2026-11-10T12:00:00') // a Tuesday

function play(
  student: string,
  game: string,
  score: number,
  total: number,
  day: string,
): FinishedPlay {
  return {
    id: `${student}-${game}-${day}-${score}`,
    student_id: student,
    game_instance_id: game,
    content_id: 'c',
    score,
    total,
    points: null,
    stars: null,
    practice_ids: null,
    started_at: `${day}T10:00:00`,
    completed_at: `${day}T10:05:00`,
  } as FinishedPlay
}

function answer(question: string, right: boolean, extra: Partial<PlayAnswer> = {}): PlayAnswer {
  return {
    session_id: 's',
    question_id: question,
    is_correct: right,
    chosen_index: null,
    answer_text: null,
    chosen_indexes: null,
    answer_list: null,
    ...extra,
  }
}

const ana = { studentId: 'ana', displayName: 'Ana' }
const ben = { studentId: 'ben', displayName: 'Ben' }
const cal = { studentId: 'cal', displayName: 'Cal' }
const dee = { studentId: 'dee', displayName: 'Dee' }
const tables = { id: 'g1', title: 'Times tables', due_at: null }
const fractions = { id: 'g2', title: 'Fractions', due_at: '2026-11-03T23:59:00' }

describe('studentsNeedingHelp', () => {
  it('does not flag a missed group game for students it is not for', () => {
    const review = { ...fractions, id: 'g3', title: 'Review', student_ids: ['ana'] }
    const plays = [play('dee', 'g1', 9, 10, '2026-11-08')]
    const flags = studentsNeedingHelp([ana, dee], [review], plays, now)
    const reasons = Object.fromEntries(flags.map((f) => [f.student.studentId, f.reasons]))
    expect(reasons.ana).toContain('Hasn’t played any games yet')
    expect(reasons.ana.some((r: string) => r.startsWith('Hasn’t played Review'))).toBe(true)
    expect(reasons.dee).toBeUndefined()
  })

  it('flags low averages, falling scores, missed due games, and no plays, with reasons', () => {
    const plays = [
      play('ana', 'g1', 2, 10, '2026-11-02'),
      play('ana', 'g2', 4, 10, '2026-11-04'),
      play('ben', 'g1', 10, 10, '2026-10-20'),
      play('ben', 'g2', 9, 10, '2026-10-22'),
      play('ben', 'g1', 6, 10, '2026-11-05'),
      play('ben', 'g2', 6, 10, '2026-11-06'),
      play('cal', 'g1', 9, 10, '2026-11-01'),
      play('cal', 'g2', 10, 10, '2026-11-02'),
    ]
    const flags = studentsNeedingHelp([ana, ben, cal, dee], [tables, fractions], plays, now)
    const reasons = Object.fromEntries(flags.map((f) => [f.student.studentId, f.reasons]))
    expect(reasons.ana).toEqual(['Averaging 30% over 2 plays'])
    expect(reasons.ben).toEqual(['Scores dropping: 95% → 60%'])
    expect(reasons.cal).toBeUndefined()
    const one = studentsNeedingHelp([ana], [tables], [play('ana', 'g1', 5, 10, '2026-11-09')], now)
    expect(one[0].reasons).toEqual(['Scored 50% on their only play'])
    expect(reasons.dee[0]).toBe('Hasn’t played any games yet')
    expect(reasons.dee[1]).toMatch(/^Hasn’t played Fractions \(due/)
    // Most reasons first.
    expect(flags[0].student.studentId).toBe('dee')
  })
})

describe('weeklyProgress', () => {
  it('buckets plays into Monday weeks, oldest first, ending this week', () => {
    const weeks = weeklyProgress(
      [
        play('ana', 'g1', 5, 10, '2026-11-09'), // this Monday
        play('ben', 'g1', 10, 10, '2026-11-10'),
        play('ana', 'g1', 8, 10, '2026-11-04'), // last week
      ],
      3,
      now,
    )
    expect(weeks.map((w) => w.start.getDate())).toEqual([26, 2, 9])
    expect(weeks.map((w) => [w.plays, w.students, w.average])).toEqual([
      [0, 0, null],
      [1, 1, 80],
      [2, 2, 75],
    ])
  })
})

describe('wrongAnswers', () => {
  const choice: Question = {
    id: 'q',
    prompt: '6 x 4?',
    choices: ['24', '20', '28'],
    answerIndex: 0,
  }
  const typed: Question = { id: 't', type: 'text', prompt: '___ is red.', answers: ['Mars'] }

  it('groups wrong choices and typed answers, most common first', () => {
    const answers = [
      answer('q', false, { chosen_index: 1 }),
      answer('q', false, { chosen_index: 1 }),
      answer('q', false, { chosen_index: 2 }),
      answer('q', false, { chosen_index: -1 }),
      answer('q', true, { chosen_index: 0 }),
    ]
    expect(wrongAnswers(choice, answers)).toEqual([
      { answer: '20', count: 2 },
      { answer: '28', count: 1 },
      { answer: 'Ran out of time', count: 1 },
    ])
    expect(
      wrongAnswers(typed, [
        answer('t', false, { answer_text: 'Venus' }),
        answer('t', false, { answer_text: ' venus ' }),
      ]),
    ).toEqual([{ answer: 'Venus', count: 2 }])
  })
})

describe('studentQuestions', () => {
  it('splits a student’s questions into ones to work on and strengths, counting shared ones once', () => {
    const q1: Question = { id: 'a', prompt: '2+2?', choices: ['4', '5'], answerIndex: 0 }
    const q2: Question = { id: 'b', prompt: '3+3?', choices: ['6', '7'], answerIndex: 0 }
    const games = [
      { title: 'Adding', questions: [q1, q2] },
      { title: 'Adding (copy)', questions: [q1] },
    ]
    const { toWorkOn, strengths } = studentQuestions(games, [
      answer('a', false, { chosen_index: 1 }),
      answer('a', true, { chosen_index: 0 }),
      answer('b', true, { chosen_index: 0 }),
      answer('b', true, { chosen_index: 0 }),
    ])
    expect(toWorkOn).toHaveLength(1)
    expect(toWorkOn[0]).toMatchObject({ gameTitle: 'Adding', right: 1, answered: 2 })
    expect(toWorkOn[0].wrong).toEqual([{ answer: '5', count: 1 }])
    expect(strengths.map((s) => s.question.id)).toEqual(['b'])
  })
})

describe('skillAccuracy', () => {
  const q = (id: string, topic?: string) =>
    ({ id, prompt: id, choices: ['a', 'b'], answerIndex: 0, ...(topic && { topic }) }) as Question
  const games = [
    { id: 'g1', questions: [q('q1', 'Fractions'), q('q2', 'Fractions'), q('q3')] },
    // Another set reuses the id q1 for a different skill: matched through the play's game.
    { id: 'g2', questions: [q('q1', 'Area')] },
  ]
  const plays = [
    { id: 's1', game_instance_id: 'g1' },
    { id: 's2', game_instance_id: 'g2' },
  ]
  const ans = (session: string, question: string, right: boolean) =>
    ({ session_id: session, question_id: question, is_correct: right }) as PlayAnswer

  it("groups answers by skill through each play's game, weakest first", () => {
    const rows = skillAccuracy(games, plays, [
      ans('s1', 'q1', true),
      ans('s1', 'q2', false),
      ans('s1', 'q3', false), // no skill: left out
      ans('s2', 'q1', false),
      ans('s2', 'q1', false),
    ])
    expect(rows).toEqual([
      { topic: 'Area', right: 0, answered: 2, percent: 0, questions: 1 },
      { topic: 'Fractions', right: 1, answered: 2, percent: 50, questions: 2 },
    ])
  })

  it('is empty when no question has a skill', () => {
    expect(skillAccuracy([{ id: 'g', questions: [q('x')] }], [], [])).toEqual([])
  })
})
