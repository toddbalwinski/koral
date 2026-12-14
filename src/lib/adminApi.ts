// What the admin page reads and changes. Every function runs an admin_*() RPC, which the server
// refuses for anyone but an admin (the admins table), so hiding the page is not the protection.
import { parseQuestionSet } from '@/lib/questionSet'
import { rpcAs, supabase } from '@/lib/supabase'
import type { GradeLevel, QuestionSet, UserRole } from '@/lib/types'
import { openViewAs } from '@/lib/viewAs'
import type { ViewAs } from '@/lib/viewAs'

export const ADMIN_PAGE_SIZE = 50

export type AdminLogEntry = {
  id: number
  admin: string
  action: string
  detail: string
  person: string | null
  at: string
}

export type AdminOverview = {
  teachers: number
  students: number
  noRole: number
  newPeople: number
  classes: number
  games: number
  plays: number
  playsThisWeek: number
  errorsThisWeek: number
  draftsToday: number
  log: AdminLogEntry[]
}

export type RoleFilter = UserRole | 'none' | null

export type AdminPerson = {
  id: string
  name: string
  email: string
  role: UserRole | null
  isAdmin: boolean
  createdAt: string
  lastSignInAt: string | null
  classes: { id: string; name: string; teaches: boolean }[]
  plays: number
}

export type AdminClass = {
  id: string
  name: string
  gradeLevel: GradeLevel
  joinCode: string
  teacherId: string
  teacherName: string
  teacherEmail: string
  students: number
  games: number
  playsThisWeek: number
  createdAt: string
}

export type AdminClassStudent = { id: string; name: string; email: string; plays: number }

/** One page of a list, and how many there are in all. */
export type Page<T> = { rows: T[]; total: number }

export async function adminOverview(): Promise<AdminOverview> {
  const { data, error } = await supabase.rpc('admin_overview')
  if (error) throw error
  return data as AdminOverview
}

export async function adminPeople(
  search: string,
  role: RoleFilter,
  page: number,
): Promise<Page<AdminPerson>> {
  const { data, error } = await supabase.rpc('admin_people', {
    search,
    only_role: role ?? undefined,
    page,
  })
  if (error) throw error
  return {
    total: data[0]?.total ?? 0,
    rows: data.map((r) => ({
      id: r.id,
      name: r.display_name || 'No name',
      email: r.email,
      role: r.role,
      isAdmin: r.is_admin,
      createdAt: r.created_at,
      lastSignInAt: r.last_sign_in_at,
      classes: r.classes as AdminPerson['classes'],
      plays: r.plays,
    })),
  }
}

export async function adminClasses(search: string, page: number): Promise<Page<AdminClass>> {
  const { data, error } = await supabase.rpc('admin_classes', { search, page })
  if (error) throw error
  return {
    total: data[0]?.total ?? 0,
    rows: data.map((r) => ({
      id: r.id,
      name: r.name,
      gradeLevel: r.grade_level as GradeLevel,
      joinCode: r.join_code,
      teacherId: r.teacher_id,
      teacherName: r.teacher_name || 'No name',
      teacherEmail: r.teacher_email,
      students: r.students,
      games: r.games,
      playsThisWeek: r.plays_this_week,
      createdAt: r.created_at,
    })),
  }
}

export async function adminClassStudents(classId: string): Promise<AdminClassStudent[]> {
  const { data, error } = await supabase.rpc('admin_class_students', { target_class: classId })
  if (error) throw error
  return data.map((r) => ({
    id: r.id,
    name: r.display_name || 'No name',
    email: r.email,
    plays: r.plays,
  }))
}

export async function adminSetRole(person: string, role: UserRole): Promise<void> {
  const { error } = await supabase.rpc('admin_set_role', { person, new_role: role })
  if (error) throw error
}

export async function adminRenamePerson(person: string, name: string): Promise<void> {
  const { error } = await supabase.rpc('admin_rename_person', { person, new_name: name })
  if (error) throw error
}

export async function adminDeletePerson(person: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_person', { person })
  if (error) throw error
}

export async function adminUpdateClass(
  classId: string,
  changes: { name: string; gradeLevel: GradeLevel; teacherId: string },
): Promise<void> {
  const { error } = await supabase.rpc('admin_update_class', {
    target_class: classId,
    new_name: changes.name,
    new_grade: changes.gradeLevel,
    new_teacher: changes.teacherId,
  })
  if (error) throw error
}

export async function adminDeleteClass(classId: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_class', { target_class: classId })
  if (error) throw error
}

export async function adminAddStudent(classId: string, student: string): Promise<void> {
  const { error } = await supabase.rpc('admin_add_student', { target_class: classId, student })
  if (error) throw error
}

export async function adminRemoveStudent(classId: string, student: string): Promise<void> {
  const { error } = await supabase.rpc('admin_remove_student', { target_class: classId, student })
  if (error) throw error
}

/**
 * Opens the app as someone else. The server records it, then has to prove it answers as that
 * person: without the request hook it would quietly show the admin's own account instead.
 */
export async function viewAs(person: ViewAs): Promise<void> {
  const { error } = await supabase.rpc('admin_start_view', { person: person.id })
  if (error) throw error
  if ((await rpcAs(person, 'who_am_i').catch(() => null)) !== person.id)
    throw new Error("The server isn't set up to view as someone else yet.")
  openViewAs(person)
}

/**
 * A game's questions with their answers, for playing it while viewing as a student (that view never
 * gets answers, and can't save a play). Asked as the admin, not as the student.
 */
export async function adminGameQuestions(gameId: string): Promise<QuestionSet> {
  return parseQuestionSet(await rpcAs(null, 'admin_game_questions', { target_game: gameId }))
}
