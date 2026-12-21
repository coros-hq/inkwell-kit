import type { Element, ElementContent } from 'hast'
import { MAX_SERIES, type ChartSpec } from './chartSpec.js'

// A chart spec as a static hast <figure>: an inline SVG, a title and a legend.
// Pure and string-free: every value from the spec ends up as a hast text node or attribute value,
// which the serializer escapes. No React, no DOM, no CSS file.

// The same colours as --ink-chart-1..8 in styles.css (light theme), used when the page does not define them.
export const CHART_FALLBACKS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948']

const color = (i: number) => `var(--ink-chart-${(i % 8) + 1},${CHART_FALLBACKS[i % 8]})`

const W = 640
const H = 260
const PAD = { top: 12, right: 16, bottom: 28, left: 40 }
const PIE = 220

const n = (v: number) => Math.round(v * 100) / 100
// en-US, so server and browser print the same text.
const format = (v: number) => (Math.abs(v) >= 1000 ? n(v).toLocaleString('en-US') : String(n(v)))

/** Four ticks with a clean step (0, 1,000, 2,000 …). Same scale as the editor's chart. */
function niceScale(max: number) {
  if (max <= 0) return { max: 1, step: 0.25 }
  const raw = max / 4
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / magnitude
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * magnitude
  return { max: step * 4, step }
}

/** A bar with rounded corners at its value end only. */
function barPath(x: number, width: number, base: number, end: number) {
  const height = Math.abs(base - end)
  if (!height) return ''
  const r = Math.min(4, width / 2, height)
  const dir = end < base ? 1 : -1
  return `M${n(x)},${n(base)} V${n(end + dir * r)} Q${n(x)},${n(end)} ${n(x + r)},${n(end)} H${n(x + width - r)} Q${n(x + width)},${n(end)} ${n(x + width)},${n(end + dir * r)} V${n(base)} Z`
}

type Props = Record<string, string | number | string[]>
const el = (tagName: string, properties: Props = {}, children: ElementContent[] = []): Element =>
  ({ type: 'element', tagName, properties: properties as Element['properties'], children })
const text = (value: string): ElementContent => ({ type: 'text', value })
const tip = (value: string) => el('title', {}, [text(value)])

const TEXT = 'fill:var(--ink-muted-foreground,currentColor);font-size:11px'
const GRID = 'stroke:var(--ink-border,rgba(128,128,128,.3))'
const SVG = 'display:block;width:100%;height:auto'

function cartesian(spec: ChartSpec, alt: string): Element {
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
  const name = (series: number, i: number, v: number) =>
    `${datasets[series].label ? `${datasets[series].label} · ` : ''}${spec.labels[i]}: ${format(v)}`

  const children: ElementContent[] = []
  for (const t of ticks) {
    children.push(
      el('line', { x1: PAD.left, x2: W - PAD.right, y1: n(y(t)), y2: n(y(t)), style: GRID }),
      el('text', { x: PAD.left - 8, y: n(y(t)), style: `${TEXT};text-anchor:end;dominant-baseline:middle` }, [text(format(t))]),
    )
  }
  spec.labels.forEach((label, i) => {
    children.push(el('text', { x: n(center(i)), y: H - PAD.bottom + 16, style: `${TEXT};text-anchor:middle` }, [text(label)]))
  })

  datasets.forEach((d, series) => {
    if (spec.type === 'bar') {
      d.data.forEach((v, i) => {
        const x = center(i) - groupWidth / 2 + series * (barWidth + 2)
        children.push(el('path', { d: barPath(x, barWidth, y(0), y(v)), style: `fill:${color(series)}` }, [tip(name(series, i, v))]))
      })
      return
    }
    if (!d.data.length) return
    const line = d.data.map((v, i) => `${i ? 'L' : 'M'}${n(center(i))},${n(y(v))}`).join(' ')
    if (spec.type === 'area') {
      children.push(el('path', { d: `${line} L${n(center(d.data.length - 1))},${n(y(0))} L${n(center(0))},${n(y(0))} Z`, style: `fill:${color(series)};opacity:.15` }))
    }
    children.push(el('path', {
      d: line,
      style: `fill:none;stroke:${color(series)};stroke-width:2;stroke-linejoin:round;stroke-linecap:round`,
    }))
    d.data.forEach((v, i) => {
      children.push(el('circle', {
        cx: n(center(i)), cy: n(y(v)), r: 4,
        style: `fill:${color(series)};stroke:var(--ink-background,none);stroke-width:2px`,
      }, [tip(name(series, i, v))]))
    })
  })

  return el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', ariaLabel: alt, style: SVG }, children)
}

function pie(spec: ChartSpec, alt: string): Element {
  // A slice cannot be negative.
  const values = spec.datasets[0].data.map((v) => Math.max(0, v))
  const total = values.reduce((a, b) => a + b, 0) || 1
  const radius = PIE / 2 - 4
  const inner = spec.type === 'donut' ? radius * 0.6 : 0
  const point = (angle: number, r: number) => `${n(PIE / 2 + r * Math.cos(angle))},${n(PIE / 2 + r * Math.sin(angle))}`

  const children: ElementContent[] = []
  let angle = -Math.PI / 2
  values.forEach((v, i) => {
    const share = v / total
    const start = angle
    angle += share * Math.PI * 2
    // An arc that ends where it starts draws nothing, so stop just short of a full turn.
    const end = Math.min(angle, start + Math.PI * 2 - 0.001)
    const large = end - start > Math.PI ? 1 : 0
    const d = inner
      ? `M${point(start, radius)} A${n(radius)},${n(radius)} 0 ${large} 1 ${point(end, radius)} L${point(end, inner)} A${n(inner)},${n(inner)} 0 ${large} 0 ${point(start, inner)} Z`
      : `M${PIE / 2},${PIE / 2} L${point(start, radius)} A${n(radius)},${n(radius)} 0 ${large} 1 ${point(end, radius)} Z`
    children.push(el('path', {
      d,
      style: `fill:${color(i)};stroke:var(--ink-background,none);stroke-width:2px`,
    }, [tip(`${spec.labels[i]}: ${format(v)} (${Math.round(share * 100)}%)`)]))
    if (share >= 0.08) {
      const middle = (start + end) / 2
      const labelRadius = radius * (inner ? 0.8 : 0.72)
      children.push(el('text', {
        x: n(PIE / 2 + labelRadius * Math.cos(middle)),
        y: n(PIE / 2 + labelRadius * Math.sin(middle)),
        style: 'fill:#fff;font-size:11px;font-weight:600;text-anchor:middle;dominant-baseline:middle',
      }, [text(`${Math.round(share * 100)}%`)]))
    }
  })

  return el('svg', { viewBox: `0 0 ${PIE} ${PIE}`, role: 'img', ariaLabel: alt, style: `${SVG};width:220px;margin:0 auto` }, children)
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const MAX_SUMMARY = 12

/** The title plus a short reading of the data, for screen readers and for anything that drops the SVG. */
export function chartAltText(spec: ChartSpec): string {
  const isPie = spec.type === 'pie' || spec.type === 'donut'
  const shown = isPie ? spec.datasets.slice(0, 1) : spec.datasets.slice(0, MAX_SERIES)
  const head = `${cap(spec.type)} chart${spec.title ? `: ${spec.title}` : ''}.`
  const pairs = (data: number[]) => {
    const part = data.slice(0, MAX_SUMMARY).map((v, i) => `${spec.labels[i]} ${format(v)}`).join(', ')
    return data.length > MAX_SUMMARY ? `${part}, and ${data.length - MAX_SUMMARY} more` : part
  }
  const body = shown.map((d, i) => `${isPie ? 'Values' : d.label || `Series ${i + 1}`}: ${pairs(d.data)}.`)
  const cut = !isPie && spec.datasets.length > MAX_SERIES ? [`Showing the first ${MAX_SERIES} of ${spec.datasets.length} series.`] : []
  return [head, ...body, ...cut].join(' ')
}

/** The chart as a <figure> element: title, SVG, legend. */
export function staticChart(spec: ChartSpec): Element {
  const isPie = spec.type === 'pie' || spec.type === 'donut'
  const alt = chartAltText(spec)
  const legend = isPie
    ? spec.labels
    : spec.datasets.slice(0, MAX_SERIES).map((d, i) => d.label ?? `Series ${i + 1}`)

  const children: ElementContent[] = []
  if (spec.title) children.push(el('figcaption', { className: ['inkwell-chart-title'], style: 'margin-bottom:12px;font-size:14px;font-weight:600' }, [text(spec.title)]))
  children.push(isPie ? pie(spec, alt) : cartesian(spec, alt))
  if (legend.length > 1) {
    children.push(el('ul', {
      className: ['inkwell-chart-legend'],
      style: 'display:flex;flex-wrap:wrap;gap:4px 16px;margin:8px 0 0;padding:0;list-style:none;font-size:12px',
    }, legend.map((label, i) => el('li', { style: 'display:flex;align-items:center;gap:6px;margin:0;padding:0' }, [
      el('span', { style: `display:inline-block;width:8px;height:8px;border-radius:2px;background:${color(i)}` }),
      text(label),
    ]))))
  }
  return el('figure', { className: ['inkwell-chart', `inkwell-chart-${spec.type}`], style: 'margin:1em 0' }, children)
}
