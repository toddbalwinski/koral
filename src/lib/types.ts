// Shared app-level domain types (used by both app/ and games/).
import type { EquippedCosmetics } from '@/lib/cosmetics'
import type { Enums } from '@/lib/database.types'

export type GradeLevel = 3 | 4 | 5 | 6 | 7
/** The grades Koral supports, in order (the database checks the same range). */
export const GRADE_LEVELS: readonly GradeLevel[] = [3, 4, 5, 6, 7]

export type UserRole = Enums<'user_role'>

export type GameTemplateId = Enums<'game_template'>

/** The Phaser games, built around tapping one of 2-4 choices. Quiz is plain HTML. */
export type ArcadeTemplateId = Exclude<GameTemplateId, 'quiz'>

/**
 * Question kinds besides plain multiple choice (which has no `type`). 'blank' is a word bank:
 * a choice question whose prompt has a ___ gap. 'text' and 'number' are typed answers and
 * 'multi' is pick-all-that-apply; those three play only in the Quiz game (playsInArcade()).
 */
export type QuestionType = 'blank' | 'text' | 'number' | 'multi' | 'order' | 'match'

/** Multiple choice, true/false (choices exactly True, False), or a word-bank blank. */
export type MultipleChoiceQuestion = {
  id: string
  type?: 'blank'
  prompt: string
  /** 2–4 answer choices, shown in this order. */
  choices: string[]
  /** Index into `choices` of the correct answer. */
  answerIndex: number
  /** Why the right answer is right; students see it after a wrong answer. */
  explanation?: string
  /** A picture for the question: a path in the question-images bucket. */
  image?: string
  /** What the picture shows, for screen readers. */
  imageAlt?: string
  /** The skill it practices ("Fractions"), for the teacher's skills view. Never sent to students. */
  topic?: string
}

/** Fill in the blank by typing: the prompt has a ___ gap; any accepted answer is right. */
export type TextQuestion = {
  id: string
  type: 'text'
  prompt: string
  /** 1–5 accepted answers, compared without case or extra spaces. */
  answers: string[]
  /** Why the right answer is right; students see it after a wrong answer. */
  explanation?: string
  /** A picture for the question: a path in the question-images bucket. */
  image?: string
  /** What the picture shows, for screen readers. */
  imageAlt?: string
  /** The skill it practices ("Fractions"), for the teacher's skills view. Never sent to students. */
  topic?: string
}

/** A typed number: "12", "0.5" or "3/4", compared by value (2/4 is 0.5). */
export type NumberQuestion = {
  id: string
  type: 'number'
  prompt: string
  answer: string
  /** Why the right answer is right; students see it after a wrong answer. */
  explanation?: string
  /** A picture for the question: a path in the question-images bucket. */
  image?: string
  /** What the picture shows, for screen readers. */
  imageAlt?: string
  /** The skill it practices ("Fractions"), for the teacher's skills view. Never sent to students. */
  topic?: string
}

/** Pick all that apply: right only when exactly the right choices are picked. */
export type MultiQuestion = {
  id: string
  type: 'multi'
  prompt: string
  choices: string[]
  /** Sorted, at least one. */
  answerIndexes: number[]
  /** Why the right answer is right; students see it after a wrong answer. */
  explanation?: string
  /** A picture for the question: a path in the question-images bucket. */
  image?: string
  /** What the picture shows, for screen readers. */
  imageAlt?: string
  /** The skill it practices ("Fractions"), for the teacher's skills view. Never sent to students. */
  topic?: string
}

/** Put in order: the items in the right order (2-6); students get them shuffled. */
export type OrderQuestion = {
  id: string
  type: 'order'
  prompt: string
  items: string[]
  /** Why the right answer is right; students see it after a wrong answer. */
  explanation?: string
  /** A picture for the question: a path in the question-images bucket. */
  image?: string
  /** What the picture shows, for screen readers. */
  imageAlt?: string
  /** The skill it practices ("Fractions"), for the teacher's skills view. Never sent to students. */
  topic?: string
}

/** Matching: each left item has one right item (2-5 pairs); students get the rights shuffled. */
export type MatchQuestion = {
  id: string
  type: 'match'
  prompt: string
  pairs: { left: string; right: string }[]
  /** Why the right answer is right; students see it after a wrong answer. */
  explanation?: string
  /** A picture for the question: a path in the question-images bucket. */
  image?: string
  /** What the picture shows, for screen readers. */
  imageAlt?: string
  /** The skill it practices ("Fractions"), for the teacher's skills view. Never sent to students. */
  topic?: string
}

export type Question =
  | MultipleChoiceQuestion
  | TextQuestion
  | NumberQuestion
  | MultiQuestion
  | OrderQuestion
  | MatchQuestion

/** The JSON stored in `game_content.question_set` and passed to every game template. */
export type QuestionSet = {
  version: 1
  title: string
  gradeLevel: GradeLevel
  questions: Question[]
}

/** A question as students receive it. The answer stays on the server. Typed questions have no choices. */
export type PlayableQuestion = {
  id: string
  type?: QuestionType
  prompt: string
  /** The choices; for 'order' the items and for 'match' the right-hand items, both shuffled. */
  choices: string[]
  /** 'match' only: the left-hand items, in order. */
  lefts?: string[]
  image?: string
  imageAlt?: string
  /**
   * When the server took a wrong choice away (the "fewer choices" support): each remaining choice's
   * original index, since answers are graded by original index.
   */
  choiceIds?: number[]
}

/** What a game template plays: a QuestionSet without the answer key. */
export type PlayableQuestionSet = Omit<QuestionSet, 'questions'> & {
  questions: PlayableQuestion[]
}

/** A tap on an answer, sent from the game to React for grading. */
export type AnswerSubmission = {
  questionId: string
  /** The tapped choice; -1 means time ran out (only in games with a timer), for every type. */
  choiceIndex?: number
  /** Typed answers ('text' and 'number' questions). */
  text?: string
  /** Picked choices ('multi' questions). */
  choiceIndexes?: number[]
  /** 'order': the items in the student's order. 'match': the right item chosen for each left. */
  list?: string[]
  /** How long the question was on screen. Used for the speed bonus. */
  elapsedMs?: number
  /** Which time through the questions (Reef Runner endless games); 0 when omitted. */
  round?: number
}

/** How an answer was graded, sent from React back to the game. */
export type AnswerResult = {
  questionId: string
  /** The choice that was graded (null for typed and pick-all answers). Differs from the tap only when a retry re-sent an answer the server already had. */
  chosenIndex: number | null
  isCorrect: boolean
  /** The right choice, or null when the teacher hid answers or the question has no single choice. */
  correctIndex: number | null
  /** Pick-all: the right choices, when answers are shown. */
  correctIndexes?: number[] | null
  /** Typed questions: an accepted answer, when answers are shown. */
  correctText?: string | null
  /** Why the right answer is right: after a wrong answer, when answers are shown. */
  explanation?: string | null
  /** Points earned for this answer (0 when wrong). */
  points: number
  /** Every fifth answer in a play: base and speed points counted double. */
  big?: boolean
  /** Reef Runner with lives: whether the player holds a shield after this answer. */
  shield?: boolean
  /** This wrong answer was absorbed by the shield, so it cost no life. */
  shielded?: boolean
  /** Timed games: the next question gets SLOWMO_FACTOR times the time (earned by a streak). */
  slowmo?: boolean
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
