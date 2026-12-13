import type { Tables } from '@/lib/database.types'
import { readInBatches } from '@/lib/paging'
import { supabase } from '@/lib/supabase'

/** A folder of one class's games. Students see its name as a heading. */
export type GameFolder = Pick<Tables<'game_folders'>, 'id' | 'class_id' | 'name'>

export const MAX_FOLDER_NAME = 60

const byName = (a: GameFolder, b: GameFolder) =>
  a.name.localeCompare(b.name, undefined, { numeric: true })

/** The folders of these classes, by name. Works for teachers and students (RLS decides). */
export async function listFolders(classIds: string[]): Promise<GameFolder[]> {
  if (classIds.length === 0) return []
  return readInBatches(
    classIds,
    async (ids) => {
      const { data, error } = await supabase
        .from('game_folders')
        .select('id, class_id, name')
        .in('class_id', ids)
      if (error) throw error
      return data
    },
    byName,
  )
}

/** A duplicate name is the only rule a teacher can trip over, so say it plainly. */
function folderError(error: { code?: string }): unknown {
  return error.code === '23505'
    ? new Error('This class already has a folder with that name.')
    : error
}

export async function createFolder(classId: string, name: string): Promise<GameFolder> {
  const { data, error } = await supabase
    .from('game_folders')
    .insert({ class_id: classId, name: name.trim() })
    .select('id, class_id, name')
    .single()
  if (error) throw folderError(error)
  return data
}

export async function renameFolder(id: string, name: string): Promise<void> {
  const { error } = await supabase.from('game_folders').update({ name: name.trim() }).eq('id', id)
  if (error) throw folderError(error)
}

/** Deletes the folder only: its games stay, in no folder. */
export async function deleteFolder(id: string): Promise<void> {
  const { error } = await supabase.from('game_folders').delete().eq('id', id)
  if (error) throw error
}
