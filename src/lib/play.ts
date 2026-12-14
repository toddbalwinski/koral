import { gradeAnswer, revealFor } from '@/lib/grading'
import { errorMessage } from '@/lib/errors'
import {
  finishPlay,
  playRewards,
  playSessionExists,
  startPlay,
  startQuestion,
  submitAnswer,
} from '@/lib/games'
import type { GameInstance } from '@/lib/games'
import { finishReview } from '@/lib/review'
import {
  answerPoints,
  isBigQuestion,
  SHIELD_STREAK,
  SLOWMO_FACTOR,
  SLOWMO_STREAK,
} from '@/lib/scoring'
import { playStars } from '@/lib/stars'
import type { AnswerResult, AnswerSubmission, GameResult, QuestionSet } from '@/lib/types'

/**
 * A finished round: the score, plus the stars, coins, and previous best stars (game-design §5-§7).
 * Practice rounds have no stars or coins; previews have local stars and no coins.
 */
export type FinishedRound = GameResult & {
  stars: number | null
  coinsAwarded: number | null
  previousBestStars: number | null
}

/**
 * One round of a game, from first tap to final score. The game player doesn't know
 * whether answers are graded by the server (students) or locally (teacher previews).
 */
export type PlayRound = {
  /** False for previews, where nothing is saved. */
  saves: boolean
  /** True for a practice round of missed questions; its score isn't shown to the teacher. */
  practice?: boolean
  /** True for a daily review (a practice round that moves due questions on and pays coins). */
  review?: boolean
  /** Called when the round appears on screen. Safe to call more than once. */
  begin: () => void
  /** A question's clock started; students' plays tell the server, which checks times with it. */
  questionStarted?: (questionId: string, round: number) => void
  grade: (answer: AnswerSubmission) => Promise<AnswerResult>
  /** Ends the round and returns the score and rewards to show. */
  finish: () => Promise<FinishedRound>
  /**
   * After the server lost the play (`isPlayGone`): why, for the student, or null if it can't
   * tell. Students' rounds only.
   */
  whyGone?: () => Promise<string | null>
}

/** The game (and its plays) was deleted while the student played. */
export const GAME_GONE =
  "This game isn't here anymore: your teacher may have deleted it. Your answers in it weren't saved."
/** The teacher removed the student from the class while they played. */
export const NOT_IN_CLASS =
  "You're not in this class anymore, so this game can't be saved. If that's a mistake, ask your teacher."

/**
 * submit_answer() and finish_play() say this when the play was deleted with its game, or the
 * student is no longer in the game's class (`whyGone` tells which).
 */
export function isPlayGone(error: unknown): boolean {
  return errorMessage(error) === 'Play session not found.'
}

/** A student's round: every answer is graded and stored by the server. */
export function studentRound(
  gameId: string,
  onlyIds?: string[],
  { review = false }: { review?: boolean } = {},
): PlayRound {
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
    review: review && onlyIds !== undefined,
    begin: () => void sessionId().catch(() => {}),
    // Fire and forget: without it the server falls back to the device's own timing.
    questionStarted: (questionId, round) =>
      void sessionId()
        .then((id) => startQuestion(id, questionId, round))
        .catch(() => {}),
    grade: async (answer) => submitAnswer(await sessionId(), answer),
    whyGone: async () => {
      const id = session ? await session.catch(() => null) : null
      if (!id) return null
      // A removed student keeps their plays; a deleted game takes them with it.
      const exists = await playSessionExists(id).catch(() => null)
      return exists === null ? null : exists ? NOT_IN_CLASS : GAME_GONE
    },
    finish: async () => {
      const id = await sessionId()
      const play = await finishPlay(id)
      const base = { score: play.score, total: play.total, points: play.points ?? undefined }
      const none = { stars: null, coinsAwarded: null, previousBestStars: null }
      if (onlyIds !== undefined) {
        if (!review) return { ...base, ...none }
        // A review: due questions move on and right ones pay coins. If that fails, the round is
        // still saved; the end screen just shows no coins.
        const coins = await finishReview(id).catch(() => null)
        return { ...base, ...none, coinsAwarded: coins }
      }
      try {
        const rewards = await playRewards(id)
        return { ...base, ...rewards }
      } catch {
        // The score is saved; the end screen just goes without stars and coins.
        return { ...base, ...none, stars: play.stars ?? null }
      }
    },
  }
}

/**
 * A teacher preview: graded in the browser from the teacher's own content, and
 * nothing is saved. Mirrors the server's submit_answer and finish_play: reveal_answers,
 * one grade per question per round, points (speed bonus, and Reef Runner's streak
 * bonus), and Reef Runner lives and rounds. With `onlyIds` it is a practice round of just
 * those questions. An admin viewing as a student plays this way too.
 */
export function previewRound(
  fullSet: QuestionSet,
  game: Pick<
    GameInstance,
    | 'template'
    | 'reveal_answers'
    | 'speed_bonus'
    | 'time_limit_seconds'
    | 'lives'
    | 'endless'
    | 'endless_star_rounds'
  >,
  onlyIds?: string[],
): PlayRound {
  const practice = onlyIds !== undefined
  const questionSet = onlyIds
    ? { ...fullSet, questions: fullSet.questions.filter((q) => onlyIds.includes(q.id)) }
    : fullSet
  const reefRunner = game.template === 'reef-runner'
  // In answer order, like play_answers ordered by answered_at.
  const graded: {
    key: string
    chosenIndex: number | null
    isCorrect: boolean
    points: number
    big: boolean
    shielded: boolean
  }[] = []
  const livesOn = reefRunner && game.lives !== null
  let shield = false
  // Like submit_answer(): slow-mo (timed games) stretches the next question's window.
  const timed = !reefRunner && game.time_limit_seconds !== null
  let slowmo = false

  return {
    saves: false,
    practice,
    begin: () => {},
    grade: async (answer) => {
      const { questionId, elapsedMs, round = 0 } = answer
      const question = questionSet.questions.find((q) => q.id === questionId)
      if (!question) throw new Error('That question is not in this game.')
      if (round < 0 || round > 999 || (round > 0 && !(reefRunner && game.endless))) {
        throw new Error('That round is not in this game.')
      }
      const reveal = game.reveal_answers
        ? revealFor(question)
        : { correctIndex: null, correctIndexes: null, correctText: null }
      // Like submit_answer(): the explanation only after a wrong answer, when answers are shown.
      const why = (isCorrect: boolean) =>
        game.reveal_answers && !isCorrect ? (question.explanation ?? null) : null
      const key = `${round}:${questionId}`
      const previous = graded.find((a) => a.key === key)
      if (previous) {
        const { chosenIndex, isCorrect, points, big, shielded } = previous
        return {
          questionId,
          chosenIndex,
          isCorrect,
          ...reveal,
          explanation: why(isCorrect),
          points,
          big,
          shield,
          shielded,
          slowmo,
        }
      }
      if (
        livesOn &&
        graded.filter((a) => !a.isCorrect && !a.shielded).length >= (game.lives ?? 0)
      ) {
        throw new Error('No lives left.')
      }
      const isCorrect = gradeAnswer(question, answer)
      const chosenIndex = answer.choiceIndex ?? null
      const streak = graded.length - graded.findLastIndex((a) => !a.isCorrect) - 1
      const big = isBigQuestion(graded.length + 1)
      const points = answerPoints({
        correct: isCorrect,
        speedBonus: game.speed_bonus,
        elapsedMs,
        timeLimitSeconds:
          game.time_limit_seconds === null
            ? null
            : game.time_limit_seconds * (timed && slowmo ? SLOWMO_FACTOR : 1),
        streak: reefRunner ? streak : undefined,
        big,
      })
      // Like submit_answer(): 5, 10, ... in a row earns a shield; it absorbs the next wrong answer.
      let shielded = false
      if (livesOn && isCorrect && (streak + 1) % SHIELD_STREAK === 0) shield = true
      else if (livesOn && !isCorrect && shield) {
        shield = false
        shielded = true
      }
      slowmo = timed && isCorrect && (streak + 1) % SLOWMO_STREAK === 0
      graded.push({ key, chosenIndex, isCorrect, points, big, shielded })
      return {
        questionId,
        chosenIndex,
        isCorrect,
        ...reveal,
        explanation: why(isCorrect),
        points,
        big,
        shield,
        shielded,
        slowmo,
      }
    },
    finish: async () => {
      const score = graded.filter((a) => a.isCorrect).length
      const stars = practice
        ? null
        : playStars({
            correct: score,
            questions: questionSet.questions.length,
            endless: reefRunner && game.endless,
            endlessStarRounds: game.endless_star_rounds,
          })
      return {
        score,
        total: Math.max(questionSet.questions.length, graded.length),
        points: graded.reduce((sum, a) => sum + a.points, 0),
        stars,
        coinsAwarded: null,
        previousBestStars: null,
      }
    },
  }
}
