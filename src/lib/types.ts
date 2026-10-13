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

/** Progress a game reports back to React after each answer. */
export type ScoreUpdate = {
  score: number
  answered: number
  total: number
}

/** What a game reports back to React when it finishes. */
export type GameResult = {
  score: number
  total: number
}
