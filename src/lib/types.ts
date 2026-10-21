// Shared app-level domain types (used by both app/ and games/).
import type { Enums } from '@/lib/database.types'

export type GradeLevel = 3 | 4 | 5

export type UserRole = Enums<'user_role'>

export type GameTemplateId = Enums<'game_template'>

export type MultipleChoiceQuestion = {
  id: string
  prompt: string
  /** 2–4 answer choices, shown in this order. */
  choices: string[]
  /** Index into `choices` of the correct answer. */
  answerIndex: number
}

/** The JSON stored in `game_content.question_set` and passed to every game template. */
export type QuestionSet = {
  version: 1
  title: string
  gradeLevel: GradeLevel
  questions: MultipleChoiceQuestion[]
}

/** A question as students receive it. The answer stays on the server. */
export type PlayableQuestion = Omit<MultipleChoiceQuestion, 'answerIndex'>

/** What a game template plays: a QuestionSet without the answer key. */
export type PlayableQuestionSet = Omit<QuestionSet, 'questions'> & {
  questions: PlayableQuestion[]
}

/** Per-game rules a template may use. Only Reef Runner uses them today. */
export type GameSettings = {
  /** Wrong answers allowed before the game ends, or null for no limit. */
  lives: number | null
  /** Start the questions again (round 1, 2, ...) instead of ending after the last one. */
  endless: boolean
}

/** A tap on an answer, sent from the game to React for grading. */
export type AnswerSubmission = {
  questionId: string
  choiceIndex: number
  /** Which time through the questions (endless games); 0 when omitted. */
  round?: number
}

/** How an answer was graded, sent from React back to the game. */
export type AnswerResult = {
  questionId: string
  /** The choice that was graded. Differs from the tap only when a retry re-sent an answer the server already had. */
  chosenIndex: number
  isCorrect: boolean
  /** The right choice, or null when the teacher hid answers. */
  correctIndex: number | null
  /** Points the server gave this answer: 10, plus 5 per answer already in the streak (max 30). */
  points: number
}

/** Progress a game reports back to React after each answer. */
export type ScoreUpdate = {
  score: number
  answered: number
  total: number
  /** Total points so far, for templates that show them (Reef Runner). */
  points?: number
}

/** What a game reports back to React when it finishes. */
export type GameResult = {
  score: number
  total: number
  /** Total points, for templates that show them (Reef Runner). */
  points?: number
}
