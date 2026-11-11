import { useAsync } from '@/app/hooks/useAsync'
import { getClassReef, listReefItems } from '@/lib/classes'

/** Loads a class's reef: unlocks, class average, and what students have put on it. */
export function useClassReef(classId: string, refreshKey = 0) {
  return useAsync(async () => {
    const [reef, items] = await Promise.all([getClassReef(classId), listReefItems(classId)])
    return reef ? { ...reef, items } : null
  }, [classId, refreshKey])
}
