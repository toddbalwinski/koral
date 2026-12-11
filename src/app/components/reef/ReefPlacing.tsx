import { plotLabel } from '@/games/reef-world/plots'
import type { Plot } from '@/lib/reefWorld'
import { anySpot } from '@/lib/reefPlacing'

/** While putting something down: what to do, the plot picker (buildings) or a random spot, Cancel. */
export function ReefPlacing({
  instruction,
  needsPlot,
  freePlots,
  plotChoice,
  onChoosePlot,
  busy,
  onPutOnPlot,
  onPutAt,
  onCancel,
}: {
  instruction: string
  needsPlot: boolean
  freePlots: readonly Plot[]
  plotChoice: string
  onChoosePlot: (plotId: string) => void
  busy: boolean
  onPutOnPlot: (plotId: string) => void
  onPutAt: (spot: { x: number; y: number }) => void
  onCancel: () => void
}) {
  return (
    <div className="reef-placing">
      <p className="reef-instruction">{instruction}</p>
      {needsPlot ? (
        freePlots.length > 0 && (
          <>
            <label className="reef-plot-choice">
              <span className="muted">Plot</span>
              <select
                value={plotChoice}
                onChange={(e) => onChoosePlot(e.target.value)}
                disabled={busy}
              >
                {freePlots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {plotLabel(p)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="button button--primary button--small"
              disabled={busy}
              onClick={() => onPutOnPlot(plotChoice)}
            >
              Place it here
            </button>
            <button
              type="button"
              className="button button--secondary button--small"
              disabled={busy}
              onClick={() =>
                onPutOnPlot(freePlots[Math.floor(Math.random() * freePlots.length)].id)
              }
            >
              Pick a plot for me
            </button>
          </>
        )
      ) : (
        <button
          type="button"
          className="button button--secondary button--small"
          disabled={busy}
          onClick={() => onPutAt(anySpot())}
        >
          Pick a spot for me
        </button>
      )}
      <button
        type="button"
        className="button button--ghost button--small"
        disabled={busy}
        onClick={onCancel}
      >
        Cancel
      </button>
    </div>
  )
}
