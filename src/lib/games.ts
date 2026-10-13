import type { Json, Tables } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import type { GameTemplateId, QuestionSet } from '@/lib/types'

export type GameInstance = Tables<'game_instances'>
export type PlaySession = Tables<'play_sessions'>

export type ClassGame = GameInstance & {
  /** Raw JSON; validate with parseQuestionSet() before playing. */
  questionSet: Json
}

const GAME_COLUMNS =
  'id, class_id, content_id, template, title, created_at, game_content(question_set)'

type GameRowWithContent = GameInstance & { game_content: { question_set: Json } | null }

function toClassGame({ game_content, ...game }: GameRowWithContent): ClassGame {
  return { ...game, questionSet: game_content?.question_set ?? null }
}

export async function listGamesForClasses(classIds: string[]): Promise<ClassGame[]> {
  if (classIds.length === 0) return []
  const { data, error } = await supabase
    .from('game_instances')
    .select(GAME_COLUMNS)
    .in('class_id', classIds)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map(toClassGame)
}

/** Saves the question set as content, then assigns it to the class as a game. */
export async function createClassGame(input: {
  classId: string
  title: string
  template: GameTemplateId
  questionSet: QuestionSet
}): Promise<void> {
  const { data: content, error: contentError } = await supabase
    .from('game_content')
    .insert({ title: input.questionSet.title, question_set: input.questionSet })
    .select('id')
    .single()
  if (contentError) throw contentError

  const { error } = await supabase.from('game_instances').insert({
    class_id: input.classId,
    content_id: content.id,
    template: input.template,
    title: input.title,
  })
  if (error) throw error
}

export async function deleteGame(gameId: string): Promise<void> {
  const { error } = await supabase.from('game_instances').delete().eq('id', gameId)
  if (error) throw error
}

export async function listPlaySessions(gameIds: string[]): Promise<PlaySession[]> {
  if (gameIds.length === 0) return []
  const { data, error } = await supabase
    .from('play_sessions')
    .select('*')
    .in('game_instance_id', gameIds)
    .order('completed_at', { ascending: false })
  if (error) throw error
  return data
}

export async function savePlaySession(input: {
  gameInstanceId: string
  score: number
  total: number
  startedAt: Date
}): Promise<void> {
  const { error } = await supabase.from('play_sessions').insert({
    game_instance_id: input.gameInstanceId,
    score: input.score,
    total: input.total,
    started_at: input.startedAt.toISOString(),
  })
  if (error) throw error
}
