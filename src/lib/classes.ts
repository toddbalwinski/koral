import type { Tables } from '@/lib/database.types'
import { allPages, byId, readInBatches } from '@/lib/paging'
import type { ReefPlacement } from '@/lib/reef'
import { supabase } from '@/lib/supabase'
import type { GradeLevel } from '@/lib/types'
import { viewingAs } from '@/lib/viewAs'

export type ClassRow = Tables<'classes'>

/** A student's supports in one class (accommodations the teacher sets; the server applies them). */
export type Supports = {
  /** 1, 1.5 or 2 times the time limit. */
  extraTime: number
  readAloud: boolean
  fewerChoices: boolean
}

/** "2× time · read aloud", or null with no supports. */
export function supportsSummary(s: Supports): string | null {
  const parts = [
    s.extraTime > 1 && `${s.extraTime}× time`,
    s.readAloud && 'read aloud',
    s.fewerChoices && 'fewer choices',
  ].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

export type ClassStudent = {
  studentId: string
  displayName: string
  /** Flagged by a teacher: hidden from classmates until the student chooses a new name. */
  nameFlagged: boolean
  /** Set by a teacher: the student can't change it. */
  nameLocked: boolean
  joinedAt: string
  supports: Supports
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

/** Teacher only: a class's name and grade. */
export async function updateClass(
  classId: string,
  changes: { name: string; gradeLevel: GradeLevel },
): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({ name: changes.name, grade_level: changes.gradeLevel })
    .eq('id', classId)
  if (error) throw error
}

/** A student's teachers' names, by class id. */
export async function myClassTeachers(): Promise<Record<string, string>> {
  const { data, error } = await supabase.rpc('my_class_teachers')
  if (error) throw error
  return Object.fromEntries(data.map((r) => [r.class_id, r.teacher_name]))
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

/**
 * The class reef: items unlocked (never fewer than before), the class's average stars per student,
 * and how many students that average is over (those active in the last 14 days).
 */
export async function getClassReef(
  classId: string,
): Promise<{ unlocked: number; average: number; active: number } | null> {
  const { data, error } = await supabase.rpc('class_reef', { target_class: classId }).maybeSingle()
  if (error) throw error
  return data
    ? { unlocked: data.unlocked, average: Number(data.average), active: data.active }
    : null
}

/** What's on a class's reef, oldest first, with who added each thing. */
export async function listReefItems(classId: string): Promise<ReefPlacement[]> {
  const { data, error } = await supabase.rpc('class_reef_items', { target_class: classId })
  if (error) throw error
  return data.map((r) => ({
    id: r.id,
    itemId: r.item_id,
    x: r.x,
    y: r.y,
    level: r.level,
    addedBy: r.added_by,
    mine: r.mine,
    spent: r.spent,
    plotId: r.plot_id,
    changedAt: r.changed_at,
    cheers: r.cheers,
    cheeredToday: r.cheered_today,
  }))
}

/** Spends the student's coins on a reef item at a world (x, y), or on a plot (ignored for water). Returns the new balance. */
export async function buyReefItem(
  classId: string,
  itemId: string,
  at?: { x: number; y: number },
  plotId?: string,
): Promise<number> {
  const { data, error } = await supabase.rpc('buy_reef_item', {
    target_class: classId,
    item_id: itemId,
    // Send null, not undefined: at_x/at_y have no SQL default, and an omitted key matches no
    // function. Generated types can't express nullable Postgres arguments, hence the casts.
    at_x: (at?.x ?? null) as number,
    at_y: (at?.y ?? null) as number,
    on_plot: plotId,
  })
  if (error) throw error
  return data
}

export async function upgradeReefItem(id: string): Promise<number> {
  const { data, error } = await supabase.rpc('upgrade_reef_item', { reef_item: id })
  if (error) throw error
  return data
}

export async function moveReefItem(
  id: string,
  at: { x: number; y: number },
  plotId?: string,
): Promise<void> {
  const { error } = await supabase.rpc('move_reef_item', {
    reef_item: id,
    at_x: at.x,
    at_y: at.y,
    on_plot: plotId,
  })
  if (error) throw error
}

/** Whether the student has had their free starter building on this class's reef. */
export async function hasReefStarter(classId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('reef_starter_claims')
    .select('class_id')
    .eq('class_id', classId)
    .maybeSingle()
  if (error) throw error
  return data !== null
}

/** Puts the student's free starter building on a plot (once per class). */
export async function claimReefStarter(
  classId: string,
  itemId: string,
  plotId: string,
): Promise<void> {
  const { error } = await supabase.rpc('claim_reef_starter', {
    target_class: classId,
    item_id: itemId,
    on_plot: plotId,
  })
  if (error) throw error
}

/** Teacher only: a new join code for the class (the old one stops working). Returns it. */
export async function refreshJoinCode(classId: string): Promise<string> {
  const { data, error } = await supabase.rpc('refresh_join_code', { target_class: classId })
  if (error) throw error
  return data
}

/** Teacher only: close (or reopen) the class to new students, keeping the code. */
export async function setJoinLocked(classId: string, locked: boolean): Promise<void> {
  const { error } = await supabase.from('classes').update({ join_locked: locked }).eq('id', classId)
  if (error) throw error
}

/** Cheers a classmate's reef item (once a day). Returns its total cheers. */
export async function cheerReefItem(id: string): Promise<number> {
  const { data, error } = await supabase.rpc('cheer_reef_item', { reef_item: id })
  if (error) throw error
  return data
}

/** A class's reef goal: an average of stars to reach, by a date, and what it earns. */
export type ReefGoal = { stars: number | null; reward: string | null; by: string | null }

/** Teacher only: sets (or, with stars null, clears) the class reef goal. */
export async function setReefGoal(classId: string, goal: ReefGoal): Promise<void> {
  const { error } = await supabase
    .from('classes')
    .update({
      reef_goal_stars: goal.stars,
      reef_goal_reward: goal.stars === null ? null : goal.reward,
      reef_goal_by: goal.stars === null ? null : goal.by,
    })
    .eq('id', classId)
  if (error) throw error
}

/** Teacher only: pauses or resumes buying and moving on the reef. */
export async function setReefPaused(classId: string, paused: boolean): Promise<void> {
  const { error } = await supabase.from('classes').update({ reef_paused: paused }).eq('id', classId)
  if (error) throw error
}

/** Teacher only: shows or hides classmates' names over their fish in the reef world. */
export async function setReefNameTags(classId: string, on: boolean): Promise<void> {
  const { error } = await supabase.from('classes').update({ reef_name_tags: on }).eq('id', classId)
  if (error) throw error
}

/** When the student last looked at this class's reef, or null on a first visit. */
export async function getReefSeen(classId: string): Promise<Date | null> {
  const { data, error } = await supabase
    .from('reef_last_seen')
    .select('seen_at')
    .eq('class_id', classId)
    .maybeSingle()
  if (error) throw error
  return data ? new Date(data.seen_at) : null
}

/** Marks the reef as just looked at ("new since your last visit"). */
export async function touchReefSeen(classId: string): Promise<void> {
  if (viewingAs()) return // an admin looking isn't the student's visit
  const { data, error: userError } = await supabase.auth.getUser()
  if (userError || !data.user) throw userError ?? new Error('Not signed in.')
  const { error } = await supabase
    .from('reef_last_seen')
    .upsert({ student_id: data.user.id, class_id: classId, seen_at: new Date().toISOString() })
  if (error) throw error
}

/** Teacher only: removes it and refunds everyone who paid for it. */
export async function removeReefItem(id: string): Promise<void> {
  const { error } = await supabase.rpc('remove_reef_item', { reef_item: id })
  if (error) throw error
}

export async function joinClass(code: string): Promise<ClassRow> {
  const { data, error } = await supabase.rpc('join_class', { code })
  if (error) throw error
  // A wrong code returns no class (not an error), so the server can count wrong tries.
  if (!data?.id) throw new Error('No class has that code. Check it with your teacher.')
  return data
}

export async function listClassStudents(classId: string): Promise<ClassStudent[]> {
  const { data, error } = await supabase
    .from('class_members')
    .select(
      'student_id, joined_at, extra_time, read_aloud, fewer_choices, profiles(display_name, name_flagged, name_locked)',
    )
    .eq('class_id', classId)
    .order('joined_at')
  if (error) throw error
  return data.map((row) => ({
    studentId: row.student_id,
    displayName: row.profiles?.display_name || 'Student',
    nameFlagged: row.profiles?.name_flagged ?? false,
    nameLocked: row.profiles?.name_locked ?? false,
    joinedAt: row.joined_at,
    supports: {
      extraTime: Number(row.extra_time),
      readAloud: row.read_aloud,
      fewerChoices: row.fewer_choices,
    },
  }))
}

/** Who is in these classes, as ids only (for counting on the teacher's home). */
export async function listMembers(
  classIds: string[],
): Promise<{ class_id: string; student_id: string }[]> {
  return readInBatches(
    classIds,
    (ids) =>
      allPages((from, to) =>
        supabase
          .from('class_members')
          .select('class_id, student_id')
          .in('class_id', ids)
          .order('class_id')
          .order('student_id')
          .range(from, to),
      ),
    (a, b) => byId(a.student_id, b.student_id),
  )
}

/** Teacher only: a student's supports in this class. */
export async function setStudentSupports(
  classId: string,
  studentId: string,
  supports: Supports,
): Promise<void> {
  const { error } = await supabase.rpc('set_student_supports', {
    target_class: classId,
    target_student: studentId,
    extra: supports.extraTime,
    aloud: supports.readAloud,
    fewer: supports.fewerChoices,
  })
  if (error) throw error
}

export async function removeStudent(classId: string, studentId: string): Promise<void> {
  const { error } = await supabase
    .from('class_members')
    .delete()
    .eq('class_id', classId)
    .eq('student_id', studentId)
  if (error) throw error
}

/** Teacher only: gives a student a new name, which they can't change afterwards. */
export async function renameStudent(studentId: string, name: string): Promise<void> {
  const { error } = await supabase.rpc('rename_student', { student: studentId, new_name: name })
  if (error) throw error
}

/** Teacher only: hides a student's name from classmates and asks them to choose another (or undoes it). */
export async function flagStudentName(studentId: string, flagged: boolean): Promise<void> {
  const { error } = await supabase.rpc('flag_student_name', { student: studentId, flagged })
  if (error) throw error
}

/**
 * Teacher only: removes a student from the class and deletes what they did in it. Returns true when
 * they were in no other class, so their whole account was deleted.
 */
export async function deleteStudentData(classId: string, studentId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('delete_student_data', {
    target_class: classId,
    student: studentId,
  })
  if (error) throw error
  return data
}
