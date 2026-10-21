import type { Json, Tables } from '@/lib/database.types'
import { parsePlayableQuestionSet } from '@/lib/questionSet'
import { supabase } from '@/lib/supabase'
import type {
  AnswerResult,
  AnswerSubmission,
  GameSettings,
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
}

/** What a student loads to play a game: no answer key. */
export type PlayableGame = {
  title: string
  template: GameTemplateId
  revealAnswers: boolean
  settings: GameSettings
  questionSet: PlayableQuestionSet
}

const GAME_COLUMNS =
  'id, class_id, content_id, template, title, reveal_answers, lives, endless, due_at, created_at'

/** Games in these classes, without content. Works for teachers and students. */
export async function listGamesForClasses(classIds: string[]): Promise<GameInstance[]> {
  if (classIds.length === 0) return []
  const { data, error } = await supabase
    .from('game_instances')
    .select(GAME_COLUMNS)
    .in('class_id', classIds)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** A teacher's games in one class, with their question sets (RLS only allows the owner). */
export async function listTeacherGames(classId: string): Promise<ClassGame[]> {
  const { data, error } = await supabase
    .from('game_instances')
    .select(`${GAME_COLUMNS}, game_content(question_set)`)
    .eq('class_id', classId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(({ game_content, ...game }) => ({
    ...game,
    questionSet: game_content?.question_set ?? null,
  }))
}

/** Rules a new Reef Runner game starts with: 2 lives, ending with "Level complete!". */
export const DEFAULT_GAME_SETTINGS: GameSettings = { lives: 2, endless: false }

/** Lives and endless only apply to Reef Runner; other templates store them off. */
function rulesColumns(template: GameTemplateId, settings: GameSettings) {
  return template === 'reef-runner'
    ? { lives: settings.lives, endless: settings.endless }
    : { lives: null, endless: false }
}

/** Assigns one of the teacher's saved question sets to a class as a game. */
export async function createClassGame(input: {
  classId: string
  contentId: string
  title: string
  template: GameTemplateId
  settings: GameSettings
  revealAnswers: boolean
  /** ISO timestamp, or null for no due date. */
  dueAt: string | null
}): Promise<void> {
  const { error } = await supabase.from('game_instances').insert({
    class_id: input.classId,
    content_id: input.contentId,
    template: input.template,
    ...rulesColumns(input.template, input.settings),
    title: input.title,
    reveal_answers: input.revealAnswers,
    due_at: input.dueAt,
  })
  if (error) throw error
}

/** Changes a game's settings. The questions are edited separately (saveQuestionSet). */
export async function updateGame(
  gameId: string,
  changes: {
    title: string
    template: GameTemplateId
    settings: GameSettings
    revealAnswers: boolean
    dueAt: string | null
  },
): Promise<void> {
  const { error } = await supabase
    .from('game_instances')
    .update({
      title: changes.title,
      template: changes.template,
      ...rulesColumns(changes.template, changes.settings),
      reveal_answers: changes.revealAnswers,
      due_at: changes.dueAt,
    })
    .eq('id', gameId)
  if (error) throw error
}

export async function deleteGame(gameId: string): Promise<void> {
  const { error } = await supabase.from('game_instances').delete().eq('id', gameId)
  if (error) throw error
}

function isFinished(play: PlaySession): play is FinishedPlay {
  return play.score !== null && play.completed_at !== null
}

/** Finished plays of these games, newest first. Unfinished plays are left out. */
export async function listPlaySessions(gameIds: string[]): Promise<FinishedPlay[]> {
  if (gameIds.length === 0) return []
  const { data, error } = await supabase
    .from('play_sessions')
    .select('*')
    .in('game_instance_id', gameIds)
    .not('completed_at', 'is', null)
    .order('completed_at', { ascending: false })
  if (error) throw error
  return data.filter(isFinished)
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
    settings: { lives: data.lives, endless: data.endless },
    questionSet: parsePlayableQuestionSet(data.question_set),
  }
}

/** Starts a play for the signed-in student and returns its session id. */
export async function startPlay(gameId: string): Promise<string> {
  const { data, error } = await supabase.rpc('start_play', { game_id: gameId })
  if (error) throw error
  return data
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
      round_number: answer.round ?? 0,
    })
    .single()
  if (error) throw error
  return {
    questionId: answer.questionId,
    chosenIndex: data.recorded_index,
    isCorrect: data.is_correct,
    correctIndex: data.correct_index,
    points: data.points,
  }
}

/** Finishes a play. The server computes the score from the graded answers. */
export async function finishPlay(sessionId: string): Promise<FinishedPlay> {
  const { data, error } = await supabase.rpc('finish_play', { session_id: sessionId })
  if (error) throw error
  if (!isFinished(data)) throw new Error("Couldn't finish the game.")
  return data
}
