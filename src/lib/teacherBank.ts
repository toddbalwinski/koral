import { allPages } from '@/lib/paging'
import { asSubject } from '@/lib/labels'
import type { Labels } from '@/lib/labels'
import { parseSavedQuestion } from '@/lib/questionSet'
import { supabase } from '@/lib/supabase'
import type { GradeLevel, Question } from '@/lib/types'

/** A question in a teacher's own bank: theirs, or one another teacher shared. */
export type SavedQuestion = Labels & {
  id: string
  question: Question
  gradeLevel: GradeLevel | null
  shared: boolean
  /** False for another teacher's shared question (read-only). */
  mine: boolean
  createdAt: string
}

/** The teacher's own saved questions and every teacher's shared ones (RLS), newest first. */
export async function listSavedQuestions(): Promise<SavedQuestion[]> {
  const { data: session } = await supabase.auth.getSession()
  const me = session.session?.user.id
  const rows = await allPages((from, to) =>
    supabase
      .from('teacher_questions')
      .select('id, teacher_id, question, grade_level, subject, tags, shared, created_at')
      .order('created_at', { ascending: false })
      .range(from, to),
  )
  return rows.flatMap((r) => {
    const question = parseSavedQuestion(r.question)
    if (!question) return []
    return [
      {
        id: r.id,
        question,
        gradeLevel: r.grade_level as GradeLevel | null,
        subject: asSubject(r.subject),
        tags: r.tags,
        shared: r.shared,
        mine: r.teacher_id === me,
        createdAt: r.created_at,
      },
    ]
  })
}

/** Saves a copy of a question to the teacher's bank, labelled like the set it came from. */
export async function saveToBank(
  question: Question,
  { gradeLevel, subject, tags }: Labels & { gradeLevel: GradeLevel },
): Promise<void> {
  const { error } = await supabase
    .from('teacher_questions')
    .insert({ question, grade_level: gradeLevel, subject, tags })
  if (error) throw error
}

export async function setQuestionShared(id: string, shared: boolean): Promise<void> {
  const { error } = await supabase.from('teacher_questions').update({ shared }).eq('id', id)
  if (error) throw error
}

export async function deleteSavedQuestion(id: string): Promise<void> {
  const { error } = await supabase.from('teacher_questions').delete().eq('id', id)
  if (error) throw error
}
