type Column = {
  /** Under the column: a week ("Nov 3") or a play ("Nov 5"). */
  label: string
  /** Percent 0-100, or null for no data (drawn as a dash, not a zero). */
  value: number | null
  /** Shown on hover and read by screen readers: "Nov 3: 78%, 12 plays". */
  detail: string
}

const WIDTH = 640
const HEIGHT = 200
const LEFT = 60
const BOTTOM = 26
const TOP = 18

/** Percent columns on a 0-100% scale: one hue, three faint gridlines, labels under each column. */
export function ColumnChart({ columns, label }: { columns: Column[]; label: string }) {
  const plotWidth = WIDTH - LEFT
  const plotHeight = HEIGHT - BOTTOM - TOP
  const step = plotWidth / Math.max(columns.length, 1)
  const barWidth = Math.min(48, step * 0.6)
  const y = (percent: number) => TOP + plotHeight * (1 - percent / 100)
  // Thin out labels so they never touch: at most about 8 across.
  const labelEvery = Math.ceil(columns.length / 8)

  return (
    <svg
      className="column-chart"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`${label}. ${columns.map((c) => c.detail).join('; ')}`}
    >
      {[0, 50, 100].map((tick) => (
        <g key={tick}>
          <line
            className={tick === 0 ? 'column-chart-base' : 'column-chart-grid'}
            x1={LEFT}
            x2={WIDTH}
            y1={y(tick)}
            y2={y(tick)}
          />
          <text className="column-chart-tick" x={LEFT - 8} y={y(tick) + 4} textAnchor="end">
            {tick}%
          </text>
        </g>
      ))}
      {columns.map((column, i) => {
        const x = LEFT + step * i + (step - barWidth) / 2
        const middle = x + barWidth / 2
        return (
          <g key={i}>
            <title>{column.detail}</title>
            {column.value === null ? (
              <line
                className="column-chart-none"
                x1={middle - 6}
                x2={middle + 6}
                y1={y(0) - 4}
                y2={y(0) - 4}
              />
            ) : (
              <>
                <rect
                  className="column-chart-bar"
                  x={x}
                  y={y(column.value)}
                  width={barWidth}
                  height={y(0) - y(column.value)}
                />
                <text
                  className="column-chart-value"
                  x={middle}
                  y={y(column.value) - 5}
                  textAnchor="middle"
                >
                  {column.value}%
                </text>
              </>
            )}
            {i % labelEvery === 0 && (
              <text className="column-chart-tick" x={middle} y={HEIGHT - 6} textAnchor="middle">
                {column.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
