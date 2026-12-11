import { reefCatalogItem } from '@/lib/reef'
import type { ReefPlacement } from '@/lib/reef'

/** For the teacher: who added the selected item, what it cost, and Remove (with a refund). */
export function ReefSelectedCard({
  item,
  onRemove,
}: {
  item: ReefPlacement
  onRemove: () => void
}) {
  return (
    <div className="reef-selected" role="status">
      <p>
        <strong>{reefCatalogItem(item.itemId)?.name}</strong>, level {item.level}, added by{' '}
        {item.addedBy ?? 'a student who left'}
        {item.spent > 0 && ` (${item.spent} coins)`}.
        {item.cheers > 0 &&
          ` ${item.cheers} ${item.cheers === 1 ? 'cheer' : 'cheers'} from classmates.`}
      </p>
      <button type="button" className="button button--secondary button--small" onClick={onRemove}>
        Remove{item.spent > 0 ? ' and refund' : ''}
      </button>
    </div>
  )
}
