// A ```chart fenced block holds a small JSON spec:
//
//   { "type": "bar", "title": "Sales", "labels": ["Mon", "Tue"],
//     "datasets": [{ "label": "Online", "data": [10, 20] }] }

export const CHART_TYPES = ['bar', 'line', 'area', 'pie', 'donut'] as const
export type ChartType = (typeof CHART_TYPES)[number]

/** Bar, line and area charts draw this many series; a pie or donut draws the first. */
export const MAX_SERIES = 8

export interface ChartDataset {
  label?: string
  data: number[]
}

export interface ChartSpec {
  type: ChartType
  title?: string
  labels: string[]
  datasets: ChartDataset[]
}

// A raw newline inside a JSON string is illegal, but word-wrapped or pasted
// titles often have one. Newlines between tokens are left alone.
const joinWrappedStrings = (raw: string) =>
  raw.replace(/"(?:[^"\\]|\\.)*"/g, (s) => s.replace(/\s*[\r\n]\s*/g, ' '))

export function parseChartSpec(raw: string): ChartSpec {
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    try {
      json = JSON.parse(joinWrappedStrings(raw))
    } catch {
      throw new Error('Invalid JSON')
    }
  }
  if (typeof json !== 'object' || json === null) throw new Error('Chart spec must be an object')
  const obj = json as Record<string, unknown>

  const type = String(obj.type ?? '').toLowerCase() as ChartType
  if (!CHART_TYPES.includes(type)) {
    throw new Error(`Unknown chart type "${obj.type}". Use ${CHART_TYPES.join(', ')}`)
  }
  if (!Array.isArray(obj.labels) || obj.labels.length === 0) throw new Error('"labels" must be a non-empty array')
  if (!Array.isArray(obj.datasets) || obj.datasets.length === 0) throw new Error('"datasets" must be a non-empty array')
  const labels = obj.labels.map(String)

  const datasets = obj.datasets.map((d, i): ChartDataset => {
    const record = d as Record<string, unknown> | null
    if (!record || !Array.isArray(record.data)) throw new Error(`datasets[${i}] must have a "data" array`)
    // Values past the last label would be drawn outside the plot.
    const data = record.data.slice(0, labels.length).map(Number)
    if (!data.every(Number.isFinite)) throw new Error(`datasets[${i}] has a value that is not a number`)
    return { label: typeof record.label === 'string' ? record.label : undefined, data }
  })

  return { type, title: typeof obj.title === 'string' ? obj.title : undefined, labels, datasets }
}

/** The markdown for a spec. `indent` keeps a block nested in a list where it was. */
export function chartBlock(spec: ChartSpec, indent = ''): string {
  const { title, type, labels, datasets } = spec
  // Keep each list of values on one line so the source stays short.
  const json = JSON.stringify({ type, title, labels, datasets }, null, 2).replace(/\[\n[^[\]{}]*\]/g, (list) =>
    list.replace(/^\[\n\s*/, '[').replace(/\n\s*\]$/, ']').replace(/\n\s*/g, ' '))
  return ['```chart', ...json.split('\n'), '```'].map((line) => indent + line).join('\n')
}
