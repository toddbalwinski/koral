// Pictures in questions (backlog #2): teachers upload to the public-read question-images bucket,
// into a folder named for their user id (Storage policies enforce both). Students see the picture
// by its public URL; random file names can't be guessed or listed.
import { supabase } from '@/lib/supabase'

const BUCKET = 'question-images'
const TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
}
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

/** Why a file can't be a question picture, or null when it can. */
export function imageProblem(file: { type: string; size: number }): string | null {
  if (!TYPES[file.type]) return 'Use a PNG, JPG, GIF or WebP picture.'
  if (file.size > MAX_IMAGE_BYTES) return 'Keep the picture under 2 MB.'
  return null
}

/** Uploads a picture for a question and returns its path (stored in the question). */
export async function uploadQuestionImage(file: File): Promise<string> {
  const problem = imageProblem(file)
  if (problem) throw new Error(problem)
  const { data: user, error: userError } = await supabase.auth.getUser()
  if (userError || !user.user) throw userError ?? new Error('Sign in again to add a picture.')
  const path = `${user.user.id}/${crypto.randomUUID()}.${TYPES[file.type]}`
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return path
}

/** The URL a picture loads from. */
export function imageUrl(path: string): string {
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
