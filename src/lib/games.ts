import type { Json, Tables } from '@/lib/database.types'
import type { PlayLimits } from '@/lib/playLimits'
import { asSubject } from '@/lib/labels'
import type { Labels } from '@/lib/labels'
import { DEFAULT_GOAL } from '@/lib/gamePresets'
import type { Goal } from '@/lib/gamePresets'
import { settingsForTemplate } from '@/lib/gameSettings'
import type { GameSettings } from '@/lib/gameSettings'
import { parsePlayableQuestionSet } from '@/lib/questionSet'
import { DEFAULT_ENDLESS_STAR_ROUNDS } from '@/lib/stars'
import { allPages, byId, newestFirst, readInBatches } from '@/lib/paging'
import { supabase } from '@/lib/supabase'
import type {
  AnswerResult,
  AnswerSubmission,
  GameTemplateId,
  PlayableQuestionSet,
} from '@/lib/types'

export type GameInstance = Tables<'game_instances'>
export type PlaySession = Tables<'play_sessions'>

/** A play that went through finish_play(), so it has a score. */
export type FinishedPlay = PlaySession & { score: number; completed_at: string }

/** A game plus its question set, answers included. Only teachers can load these. */
export type ClassGame = GameInstance & {
  /** Raw JSON; validate with parseQuestionSet() before playing. */
  questionSet: Json
  /** The question set's teacher-only subject and tags. */
  labels: Labels
}

/** What a student loads to play a game: no answer key. */
export type PlayableGame = {
  title: string
  template: GameTemplateId
  revealAnswers: boolean
  shuffleQuestions: boolean
  shuffleChoices: boolean
  speedBonus: boolean
  timeLimitSeconds: number | null
  lives: number | null
  endless: boolean
  questionSet: PlayableQuestionSet
  /** The teacher turned read-aloud on for this student (a support). */
  readAloud: boolean
}

const GAME_COLUMNS =
  'id, class_id, content_id, template, title, reveal_answers, shuffle_questions, shuffle_choices, speed_bonus, time_limit_seconds, lives, endless, due_at, opens_at, closes_at, max_attempts, created_at, goal_percent, goal_finish_percent, endless_star_rounds, student_ids, folder_id, archived_at, pinned, label, done_at'

/** Games in these classes, without content. Works for teachers and students. */
export async function listGamesForClasses(classIds: string[]): Promise<GameInstance[]> {
  if (classIds.length === 0) return []
  // In batches, so a long list of classes never makes the request URL too long.
  return readInBatches(
    classIds,
    async (ids) => {
      const { data, error } = await supabase
        .from('game_instances')
        .select(GAME_COLUMNS)
        .in('class_id', ids)
        .order('created_at', { ascending: false })
        .order('id')
      if (error) throw error
      return data
    },
    newestFirst(
      (game) => game.created_at,
      (a, b) => byId(a.id, b.id),
    ),
  )
}

/** A teacher's games in one class, with their question sets (RLS only allows the owner). */
export async function listTeacherGames(classId: string): Promise<ClassGame[]> {
  const { data, error } = await supabase
    .from('game_instances')
    .select(`${GAME_COLUMNS}, game_content(question_set, subject, tags)`)
    .eq('class_id', classId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(({ game_content, ...game }) => ({
    ...game,
    questionSet: game_content?.question_set ?? null,
    labels: { subject: asSubject(game_content?.subject), tags: game_content?.tags ?? [] },
  }))
}

/** Goal columns (game-design §9); the endless 3-star target (§5.2). */
function goalColumns(goal: Goal = DEFAULT_GOAL, endlessStarRounds = DEFAULT_ENDLESS_STAR_ROUNDS) {
  return {
    goal_percent: goal.percent,
    goal_finish_percent: goal.finishPercent,
    endless_star_rounds: endlessStarRounds,
  }
}

function settingsColumns(settings: GameSettings) {
  return {
    shuffle_questions: settings.shuffleQuestions,
    shuffle_choices: settings.shuffleChoices,
    speed_bonus: settings.speedBonus,
    time_limit_seconds: settings.timeLimitSeconds,
    lives: settings.lives,
    endless: settings.endless,
  }
}

/** A game's stored settings, in the shape the forms edit. */
export function gameSettings(game: GameInstance): GameSettings {
  return {
    shuffleQuestions: game.shuffle_questions,
    shuffleChoices: game.shuffle_choices,
    speedBonus: game.speed_bonus,
    timeLimitSeconds: game.time_limit_seconds,
    lives: game.lives,
    endless: game.endless,
  }
}

/** Assigns one of the teacher's saved question sets to a class as a game. */
export async function createClassGame(input: {
  classId: string
  contentId: string
  title: string
  template: GameTemplateId
  revealAnswers: boolean
  settings: GameSettings
  goal?: Goal
  endlessStarRounds?: number
  /** ISO timestamp, or null for no due date. */
  dueAt: string | null
  /** Opening day, closing day and tries; none when left out. */
  limits?: PlayLimits
  /** Only these students (a review for a group); the whole class when left out. */
  studentIds?: string[]
  /** A folder of the same class, or none. */
  folderId?: string | null
}): Promise<void> {
  const settings = settingsForTemplate(input.template, input.settings)
  const { error } = await supabase.from('game_instances').insert({
    class_id: input.classId,
    content_id: input.contentId,
    template: input.template,
    title: input.title,
    reveal_answers: input.revealAnswers,
    ...settingsColumns(settings),
    ...goalColumns(input.goal, input.endlessStarRounds),
    due_at: input.dueAt,
    ...input.limits,
    student_ids: input.studentIds ?? null,
    folder_id: input.folderId ?? null,
  })
  if (error) throw error
}

/** Changes a game's type and settings. The questions are edited separately (saveQuestionSet). */
export async function updateGame(
  gameId: string,
  changes: {
    title: string
    template: GameTemplateId
    revealAnswers: boolean
    settings: GameSettings
    goal: Goal
    endlessStarRounds: number
    dueAt: string | null
    limits: PlayLimits
    folderId: string | null
  },
): Promise<void> {
  const settings = settingsForTemplate(changes.template, changes.settings)
  const { error } = await supabase
    .from('game_instances')
    .update({
      title: changes.title,
      template: changes.template,
      reveal_answers: changes.revealAnswers,
      ...settingsColumns(settings),
      ...goalColumns(changes.goal, changes.endlessStarRounds),
      due_at: changes.dueAt,
      ...changes.limits,
      folder_id: changes.folderId,
    })
    .eq('id', gameId)
  if (error) throw error
}

/** Renames a game, moves it to a folder and labels it (null for none), leaving its settings alone. */
export async function organizeGame(
  gameId: string,
  changes: { title: string; folderId: string | null; label: string | null },
): Promise<void> {
  const { error } = await supabase
    .from('game_instances')
    .update({ title: changes.title, folder_id: changes.folderId, label: changes.label })
    .eq('id', gameId)
  if (error) throw error
}

/** Puts a game away (its results stay, nobody can start it), or brings it back. */
export async function archiveGame(gameId: string, archived: boolean): Promise<void> {
  const { error } = await supabase
    .from('game_instances')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('id', gameId)
  if (error) throw error
}

/** A teacher's marks on a game: pinned to the top, a label students see, done (moves to their Finished). */
export async function markGame(
  gameId: string,
  marks: Partial<Pick<GameInstance, 'pinned' | 'label' | 'done_at'>>,
): Promise<void> {
  const { error } = await supabase.from('game_instances').update(marks).eq('id', gameId)
  if (error) throw error
}

export async function deleteGame(gameId: string): Promise<void> {
  const { error } = await supabase.from('game_instances').delete().eq('id', gameId)
  if (error) throw error
}

function isFinished(play: PlaySession): play is FinishedPlay {
  return play.score !== null && play.completed_at !== null
}

/**
 * Finished plays of these games, newest first. Unfinished plays are left out, and so are
 * practice plays unless `practice` asks for only those (the student profile shows them apart).
 */
export async function listPlaySessions(
  gameIds: string[],
  { practice = false, studentId }: { practice?: boolean; studentId?: string } = {},
): Promise<FinishedPlay[]> {
  if (gameIds.length === 0) return []
  // Paged: a class passes 1000 plays within a semester, and the cut-off is silent. In batches of
  // games: a class with hundreds of games would make one request URL too long.
  const rows = await readInBatches(
    gameIds,
    (ids) =>
      allPages((from, to) => {
        const all = supabase
          .from('play_sessions')
          .select('*')
          .in('game_instance_id', ids)
          .not('completed_at', 'is', null)
        const finished = studentId ? all.eq('student_id', studentId) : all
        return (
          practice ? finished.not('practice_ids', 'is', null) : finished.is('practice_ids', null)
        )
          .order('completed_at', { ascending: false })
          .order('id')
          .range(from, to)
      }),
    newestFirst(
      (play) => play.completed_at ?? '',
      (a, b) => byId(a.id, b.id),
    ),
  )
  return rows.filter(isFinished)
}

// Playing ------------------------------------------------------------------

/** Loads a game for the signed-in student, with the answers removed by the server. */
export async function getGameForPlay(gameId: string): Promise<PlayableGame> {
  const { data, error } = await supabase.rpc('get_game_for_play', { game_id: gameId }).maybeSingle()
  if (error) throw error
  if (!data) throw new Error("This game isn't available.")
  return {
    title: data.title,
    template: data.template,
    revealAnswers: data.reveal_answers,
    shuffleQuestions: data.shuffle_questions,
    shuffleChoices: data.shuffle_choices,
    speedBonus: data.speed_bonus,
    timeLimitSeconds: data.time_limit_seconds,
    lives: data.lives,
    endless: data.endless,
    questionSet: parsePlayableQuestionSet(data.question_set),
    readAloud: data.read_aloud,
  }
}

/**
 * Starts a play for the signed-in student and returns its session id. With `onlyIds`
 * it is a practice play of just those questions, which teachers never see.
 */
export async function startPlay(gameId: string, onlyIds?: string[]): Promise<string> {
  const { data, error } = await supabase.rpc('start_play', { game_id: gameId, only_ids: onlyIds })
  if (error) throw error
  return data
}

/** Tells the server a question's clock started (the first report for a question counts). */
export async function startQuestion(
  sessionId: string,
  questionId: string,
  round: number,
): Promise<void> {
  const { error } = await supabase.rpc('start_question', {
    session_id: sessionId,
    question_id: questionId,
    round_number: round,
  })
  if (error) throw error
}

/**
 * Grades one answer on the server. Re-sending a question already answered in the same
 * round returns the original result.
 */
export async function submitAnswer(
  sessionId: string,
  answer: AnswerSubmission,
): Promise<AnswerResult> {
  const { data, error } = await supabase
    .rpc('submit_answer', {
      session_id: sessionId,
      question_id: answer.questionId,
      chosen_index: answer.choiceIndex,
      answer_text: answer.text,
      chosen_indexes: answer.choiceIndexes,
      answer_list: answer.list,
      elapsed_ms: answer.elapsedMs === undefined ? undefined : Math.round(answer.elapsedMs),
      round_number: answer.round ?? 0,
    })
    .single()
  if (error) throw error
  return {
    questionId: answer.questionId,
    chosenIndex: data.recorded_index,
    isCorrect: data.is_correct,
    correctIndex: data.correct_index,
    correctIndexes: data.correct_indexes,
    correctText: data.correct_text,
    explanation: data.explanation,
    points: data.points,
    big: data.big,
    shield: data.shield,
    shielded: data.shielded,
    slowmo: data.slowmo,
  }
}

/** Finishes a play. The server computes the score from the graded answers. */
/** Whether the student's play still exists: deleting a game deletes its plays with it. */
export async function playSessionExists(sessionId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('play_sessions')
    .select('id')
    .eq('id', sessionId)
    .maybeSingle()
  if (error) throw error
  return data !== null
}

export async function finishPlay(sessionId: string): Promise<FinishedPlay> {
  const { data, error } = await supabase.rpc('finish_play', { session_id: sessionId })
  if (error) throw error
  if (!isFinished(data)) throw new Error("Couldn't finish the game.")
  return data
}

/** What a finished play earned (game-design §6): its stars, its coins, and the best stars before it. */
export type PlayRewards = { stars: number | null; coinsAwarded: number; previousBestStars: number }

/** Rewards for one of the student's own finished plays (play_rewards()). */
export async function playRewards(sessionId: string): Promise<PlayRewards> {
  const { data, error } = await supabase.rpc('play_rewards', { session_id: sessionId })
  if (error) throw error
  const row = data[0]
  if (!row) throw new Error("Couldn't load this play's rewards.")
  return {
    stars: row.stars,
    coinsAwarded: row.coins_awarded,
    previousBestStars: row.previous_best_stars,
  }
}

/** The signed-in student's coins. */
export async function myCoinBalance(): Promise<number> {
  const { data, error } = await supabase.rpc('my_coin_balance')
  if (error) throw error
  return data
}

export type LeaderboardRow = {
  name: string
  score: number
  total: number
  points: number
  isMe: boolean
}

/** Top students for a game. Empty unless the teacher turned the class leaderboard on. */
export async function getLeaderboard(gameId: string): Promise<LeaderboardRow[]> {
  const { data, error } = await supabase.rpc('class_leaderboard', { game_id: gameId })
  if (error) throw error
  return data.map((r) => ({
    name: r.student_name,
    score: r.score,
    total: r.total,
    points: r.points,
    isMe: r.is_me,
  }))
}

/**
 * Flashcards for a game the student has played: each question they've answered with its right
 * answer. Empty when the teacher hides answers (study_cards() decides).
 */
export async function getStudyCards(
  gameId: string,
): Promise<{ questionId: string; prompt: string; answer: string }[]> {
  const { data, error } = await supabase.rpc('study_cards', { game_id: gameId })
  if (error) throw error
  return data.map((c) => ({ questionId: c.question_id, prompt: c.prompt, answer: c.answer }))
}
