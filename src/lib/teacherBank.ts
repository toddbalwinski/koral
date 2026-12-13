import { allPages } from '@/lib/paging'
import { asSubject } from '@/lib/labels'
import type { Labels } from '@/lib/labels'
import { parseSavedQuestion } from '@/lib/questionSet'
import { supabase } from '@/lib/supabase'
import type { GradeLevel, Question } from '@/lib/types'
import { viewingAs } from '@/lib/viewAs'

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
  const me = viewingAs()?.id ?? session.session?.user.id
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

/** Where a saved question came from: written by a teacher, or drafted by AI from a worksheet. */
export type QuestionSource = 'teacher' | 'ai'

/** Saves a copy of a question to the teacher's bank, labelled like the set it came from. */
export async function saveToBank(
  question: Question,
  {
    gradeLevel,
    subject,
    tags,
    source = 'teacher',
  }: Labels & { gradeLevel: GradeLevel; source?: QuestionSource },
): Promise<void> {
  const { error } = await supabase
    .from('teacher_questions')
    .insert({ question, grade_level: gradeLevel, subject, tags, source })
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
