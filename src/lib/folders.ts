import type { Tables } from '@/lib/database.types'
import { readInBatches } from '@/lib/paging'
import { supabase } from '@/lib/supabase'

/** A folder of one class's games. Students see its name as a heading. */
export type GameFolder = Pick<Tables<'game_folders'>, 'id' | 'class_id' | 'name'>

export const MAX_FOLDER_NAME = 60

/** A class's folders (the teacher's, students see them as headings), or a student's own (only theirs). */
export type FolderTable = 'game_folders' | 'student_folders'

const byName = (a: GameFolder, b: GameFolder) =>
  a.name.localeCompare(b.name, undefined, { numeric: true })

/** The folders of these classes, by name. Works for teachers and students (RLS decides). */
export async function listFolders(
  classIds: string[],
  table: FolderTable = 'game_folders',
): Promise<GameFolder[]> {
  if (classIds.length === 0) return []
  return readInBatches(
    classIds,
    async (ids) => {
      const { data, error } = await supabase
        .from(table)
        .select('id, class_id, name')
        .in('class_id', ids)
      if (error) throw error
      return data
    },
    byName,
  )
}

/** A duplicate name is the only rule anyone can trip over, so say it plainly. */
function folderError(error: { code?: string }, table: FolderTable): unknown {
  if (error.code !== '23505') return error
  return new Error(
    table === 'game_folders'
      ? 'This class already has a folder with that name.'
      : 'You already have a folder with that name.',
  )
}

/** A student's folder is theirs: the database fills in who they are. */
export async function createFolder(
  classId: string,
  name: string,
  table: FolderTable = 'game_folders',
): Promise<GameFolder> {
  const { data, error } = await supabase
    .from(table)
    .insert({ class_id: classId, name: name.trim() })
    .select('id, class_id, name')
    .single()
  if (error) throw folderError(error, table)
  return data
}

export async function renameFolder(
  id: string,
  name: string,
  table: FolderTable = 'game_folders',
): Promise<void> {
  const { error } = await supabase.from(table).update({ name: name.trim() }).eq('id', id)
  if (error) throw folderError(error, table)
}

/** Deletes the folder only: its games stay, in no folder. */
export async function deleteFolder(id: string, table: FolderTable = 'game_folders'): Promise<void> {
  const { error } = await supabase.from(table).delete().eq('id', id)
  if (error) throw error
}
