import { asSubject } from '@/lib/labels'
import type { Labels } from '@/lib/labels'
import { parseQuestionSet, tryParseQuestionSet } from '@/lib/questionSet'
import { supabase } from '@/lib/supabase'
import type { QuestionSet } from '@/lib/types'

/** One of the teacher's saved question sets (the current version only). */
export type SavedQuestionSet = Labels & {
  id: string
  title: string
  createdAt: string
  /** Null if the stored JSON doesn't validate. */
  questionSet: QuestionSet | null
}

/** The signed-in teacher's question sets, newest first. Older versions are hidden. */
export async function listQuestionSets(): Promise<SavedQuestionSet[]> {
  const { data, error } = await supabase
    .from('game_content')
    .select('id, title, question_set, created_at, subject, tags')
    .is('archived_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    createdAt: row.created_at,
    subject: asSubject(row.subject),
    tags: row.tags,
    questionSet: tryParseQuestionSet(row.question_set),
  }))
}

/** Saves a new question set and returns its id. */
export async function createQuestionSet(
  questionSet: QuestionSet,
  labels?: Labels,
): Promise<string> {
  const { data, error } = await supabase
    .from('game_content')
    .insert({
      title: questionSet.title,
      question_set: questionSet,
      ...(labels ? { subject: labels.subject, tags: labels.tags } : {}),
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

/**
 * Saves changes to a question set. If it has been played, the server keeps the old
 * version for past results and moves every game to a new version; the returned id
 * is whichever row now holds these questions.
 */
export async function saveQuestionSet(
  contentId: string,
  questionSet: QuestionSet,
): Promise<string> {
  const { data, error } = await supabase.rpc('save_question_set', {
    content_id: contentId,
    new_title: questionSet.title,
    new_question_set: questionSet,
  })
  if (error) throw error
  return data
}

/** Sets a question set's subject and tags (teacher-only labels; students never get them). */
export async function labelQuestionSet(contentId: string, labels: Labels): Promise<void> {
  const { error } = await supabase.rpc('label_question_set', {
    content_id: contentId,
    // null clears the subject; generated types can't express nullable Postgres arguments.
    new_subject: labels.subject as string,
    new_tags: labels.tags,
  })
  if (error) throw error
}

/**
 * One version of a question set by id, archived or not: a play is graded against the version it
 * started with (play_sessions.content_id). RLS lets teachers read their own sets only.
 */
export async function getQuestionSetVersion(contentId: string): Promise<QuestionSet> {
  const { data, error } = await supabase
    .from('game_content')
    .select('question_set')
    .eq('id', contentId)
    .single()
  if (error) throw error
  return parseQuestionSet(data.question_set)
}
