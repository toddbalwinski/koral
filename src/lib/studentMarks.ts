import type { Tables } from '@/lib/database.types'
import { readInBatches } from '@/lib/paging'
import { supabase } from '@/lib/supabase'

/** A student's own marks on one game: pinned, archived, in one of their folders. Only they see them. */
export type StudentMark = Pick<
  Tables<'student_game_marks'>,
  'game_id' | 'class_id' | 'pinned' | 'archived_at' | 'folder_id'
>

const COLUMNS = 'game_id, class_id, pinned, archived_at, folder_id'

/** The signed-in student's marks in these classes. */
export async function listMyMarks(classIds: string[]): Promise<StudentMark[]> {
  if (classIds.length === 0) return []
  return readInBatches(
    classIds,
    async (ids) => {
      const { data, error } = await supabase
        .from('student_game_marks')
        .select(COLUMNS)
        .in('class_id', ids)
      if (error) throw error
      return data
    },
    (a, b) => a.game_id.localeCompare(b.game_id),
  )
}

/** Sets some of the signed-in student's marks on a game (the database fills in who they are). */
export async function markMyGame(
  game: { id: string; class_id: string },
  marks: Partial<Pick<StudentMark, 'pinned' | 'archived_at' | 'folder_id'>>,
): Promise<void> {
  const { error } = await supabase
    .from('student_game_marks')
    .upsert(
      { game_id: game.id, class_id: game.class_id, ...marks },
      { onConflict: 'student_id,game_id' },
    )
  if (error) throw error
}
