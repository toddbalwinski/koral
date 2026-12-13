import { ReefScene } from '@/app/components/ReefScene'
import { useClassReef } from '@/app/hooks/useClassReef'
import { reefWater } from '@/lib/reef'

/** A still picture of a class's reef, for a card. Decorative: the link around it says what it opens. */
export function ReefThumb({ classId }: { classId: string }) {
  const reef = useClassReef(classId)
  const items = reef.data?.items ?? []
  return (
    <span className="reef-thumb" aria-hidden="true">
      <ReefScene items={items} water={reefWater(items)} label="" />
    </span>
  )
}
