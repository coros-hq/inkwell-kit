import { useMemo, useState } from 'react'
import { parseChartSpec, type ChartSpec } from './chartSpec.js'

// Series colors are assigned in a fixed order, never by rank.
const color = (i: number) => `var(--ink-chart-${(i % 8) + 1})`
const MAX_SERIES = 8

const W = 640
const H = 260
const PAD = { top: 12, right: 16, bottom: 28, left: 40 }
const PIE = 220

/** A tooltip anchored at a point given as fractions of the plot. */
type Tip = { x: number; y: number; text: string } | null

/** Four ticks with a clean step (0, 1,000, 2,000 …). */
function niceScale(max: number) {
  if (max <= 0) return { max: 1, step: 0.25 }
  const raw = max / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / magnitude
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * magnitude
  return { max: step * 4, step }
}

const format = (n: number) => (Math.abs(n) >= 1000 ? n.toLocaleString() : String(Math.round(n * 100) / 100))

/** A bar with rounded corners at its value end only. */
function barPath(x: number, width: number, base: number, end: number) {
  const height = Math.abs(base - end)
  if (!height) return ''
  const r = Math.min(4, width / 2, height)
  const dir = end < base ? 1 : -1
  return `M${x},${base} V${end + dir * r} Q${x},${end} ${x + r},${end} H${x + width - r} Q${x + width},${end} ${x + width},${end + dir * r} V${base} Z`
}

function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null
  return (
    <div className="ink-chart-tooltip" style={{ left: `${tip.x * 100}%`, top: `${tip.y * 100}%` }}>
      {tip.text}
    </div>
  )
}

function Cartesian({ spec }: { spec: ChartSpec }) {
  const [tip, setTip] = useState<Tip>(null)
  const datasets = spec.datasets.slice(0, MAX_SERIES)
  const values = datasets.flatMap((d) => d.data)
  const lowest = Math.min(0, ...values)
  const { max, step } = niceScale(Math.max(0, ...values, -lowest))
  const min = lowest < 0 ? -max : 0

  const y = (v: number) => PAD.top + (H - PAD.top - PAD.bottom) * (1 - (v - min) / (max - min))
  const band = (W - PAD.left - PAD.right) / spec.labels.length
  const center = (i: number) => PAD.left + band * (i + 0.5)
  const ticks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step)

  const barWidth = Math.min(24, (band * 0.7) / datasets.length)
  const groupWidth = barWidth * datasets.length + 2 * (datasets.length - 1)

  const hover = (series: number, i: number, x: number, v: number) => ({
    onMouseEnter: () => {
      const name = datasets[series].label
      setTip({ x: x / W, y: y(v) / H, text: `${name ? `${name} · ` : ''}${spec.labels[i]}: ${format(v)}` })
    },
    onMouseLeave: () => setTip(null),
  })

  return (
    <div className="ink-chart-plot">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spec.title ?? `${spec.type} chart`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="ink-chart-grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{format(t)}</text>
          </g>
        ))}
        {spec.labels.map((label, i) => (
          <text key={i} x={center(i)} y={H - PAD.bottom + 16} textAnchor="middle">{label}</text>
        ))}
        {datasets.map((d, series) => {
          if (spec.type === 'bar') {
            return d.data.map((v, i) => {
              const x = center(i) - groupWidth / 2 + series * (barWidth + 2)
              return <path key={`${series}-${i}`} d={barPath(x, barWidth, y(0), y(v))} fill={color(series)} {...hover(series, i, x + barWidth / 2, v)} />
            })
          }
          if (!d.data.length) return null
          const line = d.data.map((v, i) => `${i ? 'L' : 'M'}${center(i)},${y(v)}`).join(' ')
          return (
            <g key={series}>
              {spec.type === 'area' && (
                <path d={`${line} L${center(d.data.length - 1)},${y(0)} L${center(0)},${y(0)} Z`} fill={color(series)} opacity={0.15} />
              )}
              <path d={line} fill="none" stroke={color(series)} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {d.data.map((v, i) => (
                <circle key={i} className="ink-chart-point" cx={center(i)} cy={y(v)} r={4} fill={color(series)} {...hover(series, i, center(i), v)} />
              ))}
            </g>
          )
        })}
      </svg>
      <Tooltip tip={tip} />
    </div>
  )
}

function Pie({ spec }: { spec: ChartSpec }) {
  const [tip, setTip] = useState<Tip>(null)
  // A slice cannot be negative.
  const values = spec.datasets[0].data.map((v) => Math.max(0, v))
  const total = values.reduce((a, b) => a + b, 0) || 1
  const radius = PIE / 2 - 4
  const inner = spec.type === 'donut' ? radius * 0.6 : 0
  const point = (angle: number, r: number) => `${PIE / 2 + r * Math.cos(angle)},${PIE / 2 + r * Math.sin(angle)}`

  let angle = -Math.PI / 2
  return (
    <div className="ink-chart-plot ink-chart-pie">
      <svg viewBox={`0 0 ${PIE} ${PIE}`} role="img" aria-label={spec.title ?? `${spec.type} chart`}>
        {values.map((v, i) => {
          const share = v / total
          const start = angle
          angle += share * Math.PI * 2
          // An arc that ends where it starts draws nothing, so stop just short of a full turn.
          const end = Math.min(angle, start + Math.PI * 2 - 0.001)
          const large = end - start > Math.PI ? 1 : 0
          const d = inner
            ? `M${point(start, radius)} A${radius},${radius} 0 ${large} 1 ${point(end, radius)} L${point(end, inner)} A${inner},${inner} 0 ${large} 0 ${point(start, inner)} Z`
            : `M${PIE / 2},${PIE / 2} L${point(start, radius)} A${radius},${radius} 0 ${large} 1 ${point(end, radius)} Z`
          const middle = (start + end) / 2
          const labelRadius = radius * (inner ? 0.8 : 0.72)
          const x = PIE / 2 + labelRadius * Math.cos(middle)
          const y = PIE / 2 + labelRadius * Math.sin(middle)
          return (
            <g key={i}>
              <path
                className="ink-chart-slice"
                d={d}
                fill={color(i)}
                onMouseEnter={() => setTip({
                  x: x / PIE,
                  y: y / PIE,
                  text: `${spec.labels[i]}: ${format(v)} (${Math.round(share * 100)}%)`,
                })}
                onMouseLeave={() => setTip(null)}
              />
              {share >= 0.08 && (
                <text className="ink-chart-share" x={x} y={y} textAnchor="middle" dominantBaseline="middle">
                  {Math.round(share * 100)}%
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <Tooltip tip={tip} />
    </div>
  )
}

interface ChartProps {
  source: string
  /** Omitted when the editor is read only. */
  onEdit?: () => void
  onShowSource?: () => void
}

export function Chart({ source, onEdit, onShowSource }: ChartProps) {
  const [showData, setShowData] = useState(false)
  const { spec, error } = useMemo(() => {
    try {
      return { spec: parseChartSpec(source), error: '' }
    } catch (e) {
      return { spec: null, error: (e as Error).message }
    }
  }, [source])

  const actions = onShowSource && (
    <div className="ink-chart-actions">
      {spec && onEdit && <button type="button" className="ink-button" onClick={onEdit}>Edit</button>}
      <button type="button" className="ink-button" onClick={onShowSource}>Source</button>
    </div>
  )

  if (!spec) {
    return (
      <div className="ink-chart ink-chart-error">
        Chart error: {error}
        {actions}
      </div>
    )
  }

  const isPie = spec.type === 'pie' || spec.type === 'donut'
  const series = spec.datasets.map((d, i) => d.label ?? (isPie ? 'Value' : `Series ${i + 1}`))
  const legend = isPie ? spec.labels : series.slice(0, MAX_SERIES)

  return (
    <div className="ink-chart">
      {actions}
      {spec.title && <div className="ink-chart-title">{spec.title}</div>}
      {isPie ? <Pie spec={spec} /> : <Cartesian spec={spec} />}
      {legend.length > 1 && (
        <ul className="ink-chart-legend">
          {legend.map((label, i) => (
            <li key={i}><span style={{ background: color(i) }} />{label}</li>
          ))}
        </ul>
      )}
      <button type="button" className="ink-chart-toggle" aria-expanded={showData} onClick={() => setShowData(!showData)}>
        {showData ? 'Hide data' : 'Show data'}
      </button>
      {showData && (
        <table className="ink-chart-data">
          <thead>
            <tr><th />{series.map((label, i) => <th key={i}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {spec.labels.map((label, row) => (
              <tr key={row}>
                <td>{label}</td>
                {spec.datasets.map((d, i) => <td key={i}>{d.data[row] ?? ''}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
