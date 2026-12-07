import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { CHART_TYPES, parseChartSpec, type ChartSpec, type ChartType } from './chartSpec.js'

const MAX_SERIES = 8
const MAX_ROWS = 30

interface Form {
  type: ChartType
  title: string
  series: string[]
  /** One row per label. Values stay text so partial input like "-" survives. */
  rows: { label: string; values: string[] }[]
}

function initialForm(source?: string): Form {
  let spec: ChartSpec = { type: 'bar', labels: ['Mon', 'Tue', 'Wed'], datasets: [{ label: 'Series 1', data: [10, 20, 15] }] }
  if (source) {
    try { spec = parseChartSpec(source) } catch { /* start from the example */ }
  }
  return {
    type: spec.type,
    title: spec.title ?? '',
    series: spec.datasets.map((d, i) => d.label ?? `Series ${i + 1}`),
    rows: spec.labels.map((label, row) => ({ label, values: spec.datasets.map((d) => String(d.data[row] ?? 0)) })),
  }
}

function toSpec({ type, title, series, rows }: Form): ChartSpec {
  const isPie = type === 'pie' || type === 'donut'
  const data = (i: number) => rows.map((r) => Number(r.values[i]) || 0)
  return {
    type,
    title: title.trim() || undefined,
    labels: rows.map((r, i) => r.label.trim() || `Row ${i + 1}`),
    datasets: isPie ? [{ data: data(0) }] : series.map((label, i) => ({ label, data: data(i) })),
  }
}

interface ChartDialogProps {
  source?: string
  onSave: (spec: ChartSpec) => void
  onClose: () => void
}

export function ChartDialog({ source, onSave, onClose }: ChartDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [form, setForm] = useState(() => initialForm(source))
  const isPie = form.type === 'pie' || form.type === 'donut'
  const series = isPie ? ['Value'] : form.series

  useEffect(() => {
    const el = dialog.current!
    // jsdom and very old webviews have no showModal.
    if (!el.showModal) el.setAttribute('open', '')
    else if (!el.open) el.showModal()
  }, [])

  // Close the modal before handing back: while it is open the editor can't take focus.
  const cancel = () => { dialog.current?.close?.(); onClose() }
  const save = () => { dialog.current?.close?.(); onSave(toSpec(form)) }

  const update = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }))
  const updateRow = (row: number, patch: Partial<Form['rows'][number]>) =>
    setForm((f) => ({ ...f, rows: f.rows.map((r, i) => (i === row ? { ...r, ...patch } : r)) }))
  const addSeries = () => setForm((f) => ({
    ...f,
    series: [...f.series, `Series ${f.series.length + 1}`],
    rows: f.rows.map((r) => ({ ...r, values: [...r.values, '0'] })),
  }))
  const removeSeries = (at: number) => setForm((f) => ({
    ...f,
    series: f.series.filter((_, i) => i !== at),
    rows: f.rows.map((r) => ({ ...r, values: r.values.filter((_, i) => i !== at) })),
  }))

  return (
    <dialog
      ref={dialog}
      className="ink-dialog"
      aria-label={source ? 'Edit chart' : 'Insert chart'}
      onCancel={(e) => { e.preventDefault(); cancel() }}
    >
      <form onSubmit={(e) => { e.preventDefault(); save() }}>
        <header>
          <h2>{source ? 'Edit chart' : 'Insert chart'}</h2>
          <button type="button" className="ink-icon-button" aria-label="Close" onClick={cancel}><X /></button>
        </header>

        <div className="ink-segmented" role="group" aria-label="Chart type">
          {CHART_TYPES.map((type) => (
            <button key={type} type="button" aria-pressed={form.type === type} onClick={() => update({ type })}>{type}</button>
          ))}
        </div>

        <label className="ink-field">
          Title
          <input className="ink-input" value={form.title} placeholder="Optional" onChange={(e) => update({ title: e.target.value })} />
        </label>

        <div className="ink-grid">
          <table>
            <thead>
              <tr>
                <th>Label</th>
                {series.map((name, s) => (
                  <th key={s}>
                    <div>
                      <input
                        className="ink-input"
                        aria-label={`Series ${s + 1} name`}
                        value={name}
                        disabled={isPie}
                        onChange={(e) => update({ series: form.series.map((n, i) => (i === s ? e.target.value : n)) })}
                      />
                      {!isPie && form.series.length > 1 && (
                        <button type="button" className="ink-icon-button" aria-label={`Remove series ${s + 1}`} onClick={() => removeSeries(s)}><Trash2 /></button>
                      )}
                    </div>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {form.rows.map((row, r) => (
                <tr key={r}>
                  <td>
                    <input className="ink-input" aria-label={`Row ${r + 1} label`} value={row.label} onChange={(e) => updateRow(r, { label: e.target.value })} />
                  </td>
                  {series.map((_, s) => (
                    <td key={s}>
                      <input
                        className="ink-input"
                        type="number"
                        step="any"
                        aria-label={`Row ${r + 1}, series ${s + 1}`}
                        value={row.values[s] ?? ''}
                        onChange={(e) => updateRow(r, { values: row.values.map((v, i) => (i === s ? e.target.value : v)) })}
                      />
                    </td>
                  ))}
                  <td>
                    {form.rows.length > 1 && (
                      <button type="button" className="ink-icon-button" aria-label={`Remove row ${r + 1}`} onClick={() => update({ rows: form.rows.filter((_, i) => i !== r) })}><Trash2 /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer>
          <button
            type="button"
            className="ink-button"
            disabled={form.rows.length >= MAX_ROWS}
            onClick={() => update({ rows: [...form.rows, { label: '', values: form.series.map(() => '0') }] })}
          >
            <Plus /> Row
          </button>
          {!isPie && (
            <button type="button" className="ink-button" disabled={form.series.length >= MAX_SERIES} onClick={addSeries}>
              <Plus /> Series
            </button>
          )}
          <button type="button" className="ink-button ink-push" onClick={cancel}>Cancel</button>
          <button type="submit" className="ink-button ink-button-primary">{source ? 'Save' : 'Insert'}</button>
        </footer>
      </form>
    </dialog>
  )
}
