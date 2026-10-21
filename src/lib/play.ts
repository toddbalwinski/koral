import { finishPlay, startPlay, submitAnswer } from '@/lib/games'
import { answerPoints } from '@/lib/scoring'
import type { AnswerResult, AnswerSubmission, GameResult, QuestionSet } from '@/lib/types'

/**
 * One round of a game, from first tap to final score. The game player doesn't know
 * whether answers are graded by the server (students) or locally (teacher previews).
 */
export type PlayRound = {
  /** False for previews, where nothing is saved. */
  saves: boolean
  /** True for a practice round of missed questions; its score isn't shown to the teacher. */
  practice?: boolean
  /** Called when the round appears on screen. Safe to call more than once. */
  begin: () => void
  grade: (answer: AnswerSubmission) => Promise<AnswerResult>
  /** Ends the round and returns the score to show. */
  finish: () => Promise<GameResult>
}

/** A student's round: every answer is graded and stored by the server. */
export function studentRound(gameId: string, onlyIds?: string[]): PlayRound {
  let session: Promise<string> | null = null

  // Started once and shared; a failed start is retried by the next call.
  function sessionId(): Promise<string> {
    session ??= startPlay(gameId, onlyIds).catch((error: unknown) => {
      session = null
      throw error
    })
    return session
  }

  return {
    saves: true,
    practice: onlyIds !== undefined,
    begin: () => void sessionId().catch(() => {}),
    grade: async (answer) => submitAnswer(await sessionId(), answer),
    finish: async () => {
      const play = await finishPlay(await sessionId())
      return { score: play.score, total: play.total, points: play.points ?? undefined }
    },
  }
}

/**
 * A teacher preview: graded in the browser from the teacher's own content, and
 * nothing is saved. Mirrors the server's reveal_answers behaviour.
 */
export function previewRound(
  questionSet: QuestionSet,
  revealAnswers: boolean,
  settings: { speedBonus: boolean; timeLimitSeconds: number | null } = {
    speedBonus: false,
    timeLimitSeconds: null,
  },
): PlayRound {
  const answers = new Map<string, number>()
  let points = 0

  return {
    saves: false,
    begin: () => {},
    grade: async ({ questionId, choiceIndex, elapsedMs }) => {
      const question = questionSet.questions.find((q) => q.id === questionId)
      if (!question) throw new Error('That question is not in this game.')
      const first = !answers.has(questionId)
      const chosenIndex = answers.get(questionId) ?? choiceIndex
      answers.set(questionId, chosenIndex)
      const isCorrect = chosenIndex === question.answerIndex
      const earned = answerPoints({ correct: isCorrect, elapsedMs, ...settings })
      // Only the first answer to a question counts, like the server.
      if (first) points += earned
      return {
        questionId,
        chosenIndex,
        isCorrect,
        correctIndex: revealAnswers ? question.answerIndex : null,
        points: earned,
      }
    },
    finish: async () => {
      const score = questionSet.questions.filter((q) => answers.get(q.id) === q.answerIndex).length
      return { score, total: questionSet.questions.length, points }
    },
  }
}
