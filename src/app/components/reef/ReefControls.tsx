import { ReefPlacing } from '@/app/components/reef/ReefPlacing'
import { ReefSelected } from '@/app/components/reef/ReefSelected'
import type { ReefActions } from '@/app/hooks/useReefActions'
import type { ReefPlacement } from '@/lib/reef'
import { selectionOf } from '@/lib/reefPlacing'
import type { Plot } from '@/lib/reefWorld'

/** Under the reef: placing steps, or the selected item, or a hint; then the last message. */
export function ReefControls({
  actions,
  items,
  instruction,
  freePlots,
  plotChoice,
  onChoosePlot,
  coinsLeft,
  paused,
  exploring,
}: {
  actions: ReefActions
  items: readonly ReefPlacement[]
  instruction: string | null
  freePlots: readonly Plot[]
  plotChoice: string
  onChoosePlot: (plotId: string) => void
  coinsLeft: number
  paused: boolean
  exploring: boolean
}) {
  const placing = actions.mode.kind !== 'look'
  const selection = selectionOf(items, actions.selectedId)
  const selected = items.find((i) => i.id === actions.selectedId) ?? null
  const placed = items.filter((i) => i.x !== null)
  return (
    <div className="reef-controls" aria-live="polite">
      {instruction && (
        <ReefPlacing
          instruction={instruction}
          needsPlot={actions.placeItem?.size != null}
          freePlots={freePlots}
          plotChoice={plotChoice}
          onChoosePlot={onChoosePlot}
          busy={actions.busy}
          onPutOnPlot={actions.putOnPlot}
          onPutAt={actions.putAt}
          onCancel={() => actions.setMode({ kind: 'look' })}
        />
      )}
      {!placing && selection && (
        <ReefSelected
          selected={selection.selected}
          selectedItem={selection.selectedItem}
          coinsLeft={coinsLeft}
          paused={paused}
          actions={actions}
        />
      )}
      {!placing && !selected && !exploring && placed.length > 0 && (
        <p className="muted">Tap anything on the reef to make it bigger.</p>
      )}
      {actions.done && (
        <p className="success" role="status">
          {actions.done}
        </p>
      )}
      {actions.error && (
        <p className="form-error" role="alert">
          {actions.error}
        </p>
      )}
    </div>
  )
}
