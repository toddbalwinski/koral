// One play, question by question, for the teacher's attempt history (student profile).
import type { Tables } from '@/lib/database.types'
import { correctAnswerText } from '@/lib/grading'
import { answerText } from '@/lib/insights'
import type { QuestionSet } from '@/lib/types'

/** The stored answer columns the history needs. */
export type AttemptAnswer = Pick<
  Tables<'play_answers'>,
  | 'question_id'
  | 'round'
  | 'answered_at'
  | 'is_correct'
  | 'points'
  | 'chosen_index'
  | 'chosen_indexes'
  | 'answer_text'
  | 'answer_list'
  | 'elapsed_ms'
  | 'speed_points'
  | 'streak_points'
>

export type AttemptRow = {
  key: string
  /** 1, 2, 3, ... in the order they were answered. */
  number: number
  /** Which time through the questions (endless games); 0 otherwise. */
  round: number
  prompt: string
  answer: string
  rightAnswer: string
  result: 'right' | 'wrong' | 'timeout'
  points: number
  /** How the points split, or null for answers saved before the split was recorded. */
  breakdown: { base: number; speed: number; streak: number } | null
  /** Seconds taken, or null when not recorded. */
  seconds: number | null
}

/**
 * Every answer in a play, in the order given, against the question set version the play used
 * (so an edited question shows as it was asked).
 */
export function attemptRows(
  questionSet: QuestionSet,
  answers: readonly AttemptAnswer[],
): AttemptRow[] {
  return [...answers]
    .sort((a, b) => new Date(a.answered_at).getTime() - new Date(b.answered_at).getTime())
    .map((a, i) => {
      const question = questionSet.questions.find((q) => q.id === a.question_id)
      const asText = { ...a, session_id: '' }
      return {
        key: `${a.round}:${a.question_id}`,
        number: i + 1,
        round: a.round,
        prompt: question?.prompt ?? '(This question was changed or removed)',
        answer: question
          ? answerText(question, asText)
          : a.chosen_index === -1
            ? 'Ran out of time'
            : '?',
        rightAnswer: question ? correctAnswerText(question) : '—',
        result: a.chosen_index === -1 ? 'timeout' : a.is_correct ? 'right' : 'wrong',
        points: a.points,
        breakdown:
          a.speed_points != null && a.streak_points != null
            ? {
                base: a.points - a.speed_points - a.streak_points,
                speed: a.speed_points,
                streak: a.streak_points,
              }
            : null,
        seconds: a.elapsed_ms != null ? a.elapsed_ms / 1000 : null,
      }
    })
}

/** "4.3 s" under 10 seconds, "13 s" after, "—" when not recorded. */
export function formatSeconds(seconds: number | null): string {
  if (seconds === null) return '—'
  return seconds < 10 ? `${seconds.toFixed(1)} s` : `${Math.round(seconds)} s`
}
