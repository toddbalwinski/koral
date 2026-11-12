import { isForStudent } from '@/lib/assignments'
// What a teacher can learn from the plays and answers already stored: who needs help and
// why, how the class is doing week by week, what students answer when they're wrong, and
// which questions one student finds hard or easy. Pure functions; the screens load the data.
import { formatShortDate, isPast } from '@/lib/dates'
import { answerKey } from '@/lib/grading'
import type { FinishedPlay } from '@/lib/games'
import { averagePercent } from '@/lib/results'
import type { PlayAnswer } from '@/lib/results'
import type { Question } from '@/lib/types'

/** Averages under this flag a student. */
export const LOW_AVERAGE = 60
/** A drop this large (percentage points) between earlier and recent plays flags a student. */
export const FALLING_BY = 15

type Student = { studentId: string; displayName: string }
type Game = { id: string; title: string; due_at: string | null; student_ids?: string[] | null }

export type StudentFlag = {
  student: Student
  /** Plain sentences a teacher can act on, most important first. */
  reasons: string[]
  average: number | null
  plays: number
}

const byTime = (a: FinishedPlay, b: FinishedPlay) =>
  new Date(a.completed_at).getTime() - new Date(b.completed_at).getTime()

/**
 * Students who may need help, with why: averaging under 60% (or one play under it), scores
 * falling by 15 points or more between their earlier and recent plays (four or more), due
 * games not played, or no plays at all. Most reasons first, then lowest average.
 */
export function studentsNeedingHelp(
  students: readonly Student[],
  games: readonly Game[],
  plays: readonly FinishedPlay[],
  now = new Date(),
): StudentFlag[] {
  const flags: StudentFlag[] = []
  for (const student of students) {
    const own = plays.filter((p) => p.student_id === student.studentId).sort(byTime)
    const average = averagePercent(own)
    const reasons: string[] = []

    if (own.length === 0 && games.length > 0) reasons.push('Hasn’t played any games yet')
    if (average !== null && average < LOW_AVERAGE) {
      reasons.push(
        own.length === 1
          ? `Scored ${average}% on their only play`
          : `Averaging ${average}% over ${own.length} plays`,
      )
    }
    if (own.length >= 4) {
      const half = Math.floor(own.length / 2)
      const earlier = averagePercent(own.slice(0, half))!
      const recent = averagePercent(own.slice(own.length - half))!
      if (earlier - recent >= FALLING_BY) reasons.push(`Scores dropping: ${earlier}% → ${recent}%`)
    }
    const missed = games.filter(
      (g) =>
        g.due_at !== null &&
        isPast(g.due_at, now) &&
        isForStudent(g, student.studentId) &&
        !own.some((p) => p.game_instance_id === g.id),
    )
    if (missed.length === 1) {
      reasons.push(`Hasn’t played ${missed[0].title} (due ${formatShortDate(missed[0].due_at!)})`)
    } else if (missed.length > 1) {
      reasons.push(`Hasn’t played ${missed.length} games that are due`)
    }

    if (reasons.length > 0) flags.push({ student, reasons, average, plays: own.length })
  }
  return flags.sort(
    (a, b) => b.reasons.length - a.reasons.length || (a.average ?? -1) - (b.average ?? -1),
  )
}

export type Week = {
  /** Monday 00:00 local time. */
  start: Date
  plays: number
  /** Students who finished at least one play that week. */
  students: number
  /** Average score that week, or null with no plays. */
  average: number | null
}

function mondayOf(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d
}

/** The last `weeks` weeks (oldest first, ending this week) with plays, students, and average. */
export function weeklyProgress(
  plays: readonly FinishedPlay[],
  weeks = 8,
  now = new Date(),
): Week[] {
  const thisWeek = mondayOf(now)
  return Array.from({ length: weeks }, (_, i) => {
    const start = new Date(thisWeek)
    start.setDate(start.getDate() - 7 * (weeks - 1 - i))
    const end = new Date(start)
    end.setDate(end.getDate() + 7)
    const inWeek = plays.filter((p) => {
      const t = new Date(p.completed_at)
      return t >= start && t < end
    })
    return {
      start,
      plays: inWeek.length,
      students: new Set(inWeek.map((p) => p.student_id)).size,
      average: averagePercent(inWeek),
    }
  })
}

/** How a wrong answer reads to a teacher: the picked choice(s), the typed text, or a timeout. */
export function answerText(question: Question, answer: PlayAnswer): string {
  // `!= null` on purpose: rows from older code (or the mock) may lack a column entirely.
  if (answer.chosen_index === -1) return 'Ran out of time'
  if (answer.answer_text != null) return answer.answer_text.trim()
  if (answer.answer_list != null) {
    if (question.type === 'match') {
      return question.pairs.map((p, i) => `${p.left} → ${answer.answer_list![i] ?? '?'}`).join('; ')
    }
    return answer.answer_list.join(' → ')
  }
  if (answer.chosen_indexes != null && 'choices' in question) {
    return [...answer.chosen_indexes]
      .sort((a, b) => a - b)
      .map((i) => question.choices[i] ?? '?')
      .join(', ')
  }
  if (answer.chosen_index != null && 'choices' in question) {
    return question.choices[answer.chosen_index] ?? '?'
  }
  return '?'
}

/**
 * The wrong answers given to one question, most common first: "40% correct" says something
 * is wrong; "7 students answered 24" says what they think. Typed answers group without case
 * or extra spaces.
 */
export function wrongAnswers(
  question: Question,
  answers: readonly PlayAnswer[],
): { answer: string; count: number }[] {
  const groups = new Map<string, { answer: string; count: number }>()
  for (const a of answers) {
    if (a.question_id !== question.id || a.is_correct) continue
    const text = answerText(question, a)
    const key = answerKey(text)
    const group = groups.get(key) ?? { answer: text, count: 0 }
    group.count += 1
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.answer.localeCompare(b.answer))
}

export type QuestionRecord = {
  question: Question
  /** The game it was played in. */
  gameTitle: string
  right: number
  answered: number
  /** This student's wrong answers to it, most common first. */
  wrong: { answer: string; count: number }[]
}

/**
 * One student's record on each question they've answered: questions to work on (answered
 * wrong at least once, lowest accuracy first) and strengths (always right, answered twice or
 * more). Questions are found by id in the games' question sets.
 */
export function studentQuestions(
  games: readonly { title: string; questions: readonly Question[] }[],
  answers: readonly PlayAnswer[],
): { toWorkOn: QuestionRecord[]; strengths: QuestionRecord[] } {
  const records: QuestionRecord[] = []
  // A duplicated game shares its questions (and ids); count each question once.
  const seen = new Set<string>()
  for (const game of games) {
    for (const question of game.questions) {
      if (seen.has(question.id)) continue
      seen.add(question.id)
      const own = answers.filter((a) => a.question_id === question.id)
      if (own.length === 0) continue
      records.push({
        question,
        gameTitle: game.title,
        right: own.filter((a) => a.is_correct).length,
        answered: own.length,
        wrong: wrongAnswers(question, own),
      })
    }
  }
  const rate = (r: QuestionRecord) => r.right / r.answered
  return {
    toWorkOn: records.filter((r) => r.right < r.answered).sort((a, b) => rate(a) - rate(b)),
    strengths: records.filter((r) => r.right === r.answered && r.answered >= 2),
  }
}

export type SkillRow = {
  topic: string
  right: number
  answered: number
  percent: number
  /** Questions with this skill that were answered. */
  questions: number
}

/**
 * Accuracy per skill (the questions' topics), weakest first. Answers are matched to questions
 * through their play's game, since question ids are only unique within one set.
 */
export function skillAccuracy(
  games: readonly { id: string; questions: readonly Question[] }[],
  plays: readonly { id: string; game_instance_id: string }[],
  answers: readonly Pick<PlayAnswer, 'session_id' | 'question_id' | 'is_correct'>[],
): SkillRow[] {
  const gameOfPlay = new Map(plays.map((p) => [p.id, p.game_instance_id]))
  const topicOf = new Map<string, string>()
  for (const game of games) {
    for (const question of game.questions) {
      const topic = question.topic?.trim()
      if (topic) topicOf.set(`${game.id}|${question.id}`, topic)
    }
  }
  const rows = new Map<string, { right: number; answered: number; questions: Set<string> }>()
  for (const a of answers) {
    const key = `${gameOfPlay.get(a.session_id)}|${a.question_id}`
    const topic = topicOf.get(key)
    if (!topic) continue
    const row = rows.get(topic) ?? { right: 0, answered: 0, questions: new Set<string>() }
    row.answered++
    if (a.is_correct) row.right++
    row.questions.add(key)
    rows.set(topic, row)
  }
  return [...rows]
    .map(([topic, r]) => ({
      topic,
      right: r.right,
      answered: r.answered,
      percent: Math.round((r.right / r.answered) * 100),
      questions: r.questions.size,
    }))
    .sort((a, b) => a.percent - b.percent || a.topic.localeCompare(b.topic))
}
