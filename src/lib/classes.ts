import type { Tables } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'
import type { GradeLevel } from '@/lib/types'

export type ClassRow = Tables<'classes'>

export type ClassStudent = {
  studentId: string
  displayName: string
  joinedAt: string
}

/** Teachers get the classes they own; students get the classes they joined (RLS decides). */
export async function listClasses(): Promise<ClassRow[]> {
  const { data, error } = await supabase.from('classes').select('*').order('created_at')
  if (error) throw error
  return data
}

export async function createClass(input: {
  name: string
  gradeLevel: GradeLevel
}): Promise<ClassRow> {
  const { data, error } = await supabase
    .from('classes')
    .insert({ name: input.name, grade_level: input.gradeLevel })
    .select()
    .single()
  if (error) throw error
  return data
}

export async function setLeaderboard(classId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({ leaderboard_enabled: enabled })
    .eq('id', classId)
  if (error) throw error
}

/** Turns coins and the shop on or off for a class (coins still accrue when off). */
export async function setRewards(classId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({ rewards_enabled: enabled })
    .eq('id', classId)
  if (error) throw error
}

/** Shows or hides the class reef (game-design §11). */
export async function setReefEnabled(classId: string, enabled: boolean): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({ reef_enabled: enabled })
    .eq('id', classId)
  if (error) throw error
}

/** The class reef: items unlocked (never fewer than before) and the class's average stars per student. */
export async function getClassReef(
  classId: string,
): Promise<{ unlocked: number; average: number } | null> {
  const { data, error } = await supabase.rpc('class_reef', { target_class: classId }).maybeSingle()
  if (error) throw error
  return data ? { unlocked: data.unlocked, average: Number(data.average) } : null
}

export async function joinClass(code: string): Promise<ClassRow> {
  const { data, error } = await supabase.rpc('join_class', { code })
  if (error) throw error
  return data
}

export async function listClassStudents(classId: string): Promise<ClassStudent[]> {
  const { data, error } = await supabase
    .from('class_members')
    .select('student_id, joined_at, profiles(display_name)')
    .eq('class_id', classId)
    .order('joined_at')
  if (error) throw error
  return data.map((row) => ({
    studentId: row.student_id,
    displayName: row.profiles?.display_name || 'Student',
    joinedAt: row.joined_at,
  }))
}

export async function removeStudent(classId: string, studentId: string): Promise<void> {
  const { error } = await supabase
    .from('class_members')
    .delete()
    .eq('class_id', classId)
    .eq('student_id', studentId)
  if (error) throw error
}
