// Shared app-level domain types (used by both app/ and games/).
import type { EquippedCosmetics } from '@/lib/cosmetics'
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

/** A tap on an answer, sent from the game to React for grading. */
export type AnswerSubmission = {
  questionId: string
  /** -1 means time ran out (only in games with a timer). */
  choiceIndex: number
  /** How long the question was on screen. Used for the speed bonus. */
  elapsedMs?: number
  /** Which time through the questions (Reef Runner endless games); 0 when omitted. */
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
  /** Points earned for this answer (0 when wrong). */
  points: number
}

/** Progress a game reports back to React after each answer. */
export type ScoreUpdate = {
  score: number
  answered: number
  total: number
  /** Total points so far, when the game reports them. */
  points?: number
}

/** What a game reports back to React when it finishes. */
export type GameResult = {
  score: number
  total: number
  /** Total points, when the game reports them. */
  points?: number
}

/** Per-game settings a scene needs while playing. */
export type GameOptions = {
  /** Seconds per question, or null for no timer. */
  timeLimitSeconds: number | null
  /** Show points earned per answer. */
  speedBonus: boolean
  /** Reef Runner: wrong answers allowed before the game ends; null or omitted for no limit. */
  lives?: number | null
  /** Reef Runner: repeat the questions in new rounds until the lives run out. */
  endless?: boolean
  /** Reef Runner: the player's best points so far; null or omitted when unknown (previews). */
  bestPoints?: number | null
  /** Cosmetics the student wears (game-design §12); scenes only change colors. */
  cosmetics?: EquippedCosmetics
}
