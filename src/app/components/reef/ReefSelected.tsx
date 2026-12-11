import { Link } from '@/app/components/Link'
import type { ReefActions } from '@/app/hooks/useReefActions'
import { ownerLabel } from '@/games/reef-world/plots'
import { cheerReefItem, upgradeReefItem } from '@/lib/classes'
import { upgradeCost } from '@/lib/reef'
import type { ReefCatalogItem, ReefPlacement } from '@/lib/reef'

/** The tapped item: who added it, cheers, and Cheer, Make it bigger, a link, or Move it. */
export function ReefSelected({
  selected,
  selectedItem,
  coinsLeft,
  paused,
  actions,
}: {
  selected: ReefPlacement
  selectedItem: ReefCatalogItem
  coinsLeft: number
  paused: boolean
  actions: ReefActions
}) {
  const nextCost = upgradeCost(selectedItem, selected.level)
  return (
    <div className="reef-selected">
      <p>
        <strong>{selectedItem.name}</strong>, level {selected.level}, added by{' '}
        {ownerLabel(selected)}.
        {selected.cheers > 0 &&
          ` ${selected.cheers} ${selected.cheers === 1 ? 'cheer' : 'cheers'}.`}
      </p>
      {!selected.mine && selected.x !== null && (
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={actions.busy || selected.cheeredToday}
          onClick={() =>
            void actions.act(
              () => cheerReefItem(selected.id).then(() => undefined),
              `You cheered the ${selectedItem.name.toLowerCase()}!`,
            )
          }
        >
          {selected.cheeredToday ? 'Cheered today' : 'Cheer'}
        </button>
      )}
      {nextCost !== null && (
        <button
          type="button"
          className="button button--primary button--small"
          disabled={actions.busy || paused || coinsLeft < nextCost}
          onClick={() =>
            void actions.act(
              () => upgradeReefItem(selected.id),
              `The ${selectedItem.name.toLowerCase()} grew to level ${selected.level + 1}!`,
            )
          }
        >
          Make it bigger · {nextCost} coins
        </button>
      )}
      {selectedItem.id === 'arcade' && (
        <Link to="/" className="button button--secondary button--small">
          Play your class's games
        </Link>
      )}
      {selectedItem.id === 'library' && (
        <Link to="/progress" className="button button--secondary button--small">
          Practice with flashcards
        </Link>
      )}
      {nextCost === null && selectedItem.kind !== 'water' && (
        <span className="muted">As big as it gets!</span>
      )}
      {selected.mine && selected.x !== null && (
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={actions.busy || paused}
          onClick={() => actions.setMode({ kind: 'move', item: selected })}
        >
          Move it
        </button>
      )}
    </div>
  )
}
