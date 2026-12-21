import { useState, type CSSProperties } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { CHART_TYPES, parseChartSpec, type ChartSpec, type ChartType } from './chartSpec.js'
import { useEditorUI } from './components.js'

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
  /** The editor's theme, for a dialog that your component renders outside the editor. */
  scope: { theme: string; style: CSSProperties; dir?: 'ltr' | 'rtl' }
  onSave: (spec: ChartSpec) => void
  onClose: () => void
}

export function ChartDialog({ source, scope, onSave, onClose }: ChartDialogProps) {
  const { components: { Button, Dialog, Input, SegmentedControl }, labels } = useEditorUI()
  const [form, setForm] = useState(() => initialForm(source))
  const isPie = form.type === 'pie' || form.type === 'donut'
  const series = isPie ? [labels.value] : form.series
  // Inside the dialog there is no editor selection to protect.
  const keep = () => {}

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
  const save = () => onSave(toSpec(form))
  const typeLabels = { bar: labels.barChart, line: labels.lineChart, area: labels.areaChart, pie: labels.pieChart, donut: labels.donutChart }

  return (
    <Dialog
      title={source ? labels.editChartTitle : labels.insertChartTitle}
      closeLabel={labels.close}
      onClose={onClose}
      onSubmit={save}
      footer={
        <div className="ink-scope ink-actions" data-theme={scope.theme} dir={scope.dir} style={scope.style}>
          <Button label={labels.row} icon={<Plus />} variant="outline" disabled={form.rows.length >= MAX_ROWS} onMouseDown={keep}
            onClick={() => update({ rows: [...form.rows, { label: '', values: form.series.map(() => '0') }] })}>
            {labels.row}
          </Button>
          {!isPie && (
            <Button label={labels.series} icon={<Plus />} variant="outline" disabled={form.series.length >= MAX_SERIES} onMouseDown={keep} onClick={addSeries}>
              {labels.series}
            </Button>
          )}
          <span className="ink-push" />
          <Button label={labels.cancel} variant="outline" onMouseDown={keep} onClick={onClose}>{labels.cancel}</Button>
          <Button label={source ? labels.save : labels.insert} variant="primary" onMouseDown={keep} onClick={save}>
            {source ? labels.save : labels.insert}
          </Button>
        </div>
      }
    >
      <div className="ink-scope ink-chart-form" data-theme={scope.theme} dir={scope.dir} style={scope.style}>
        <SegmentedControl
          label={labels.chartType}
          value={form.type}
          options={CHART_TYPES.map((type) => ({ value: type, label: typeLabels[type] }))}
          onChange={(type) => update({ type: type as ChartType })}
        />

        <div className="ink-field">
          <span>{labels.title}</span>
          <Input label={labels.title} value={form.title} placeholder={labels.optional} onChange={(title) => update({ title })} />
        </div>

        <div className="ink-grid">
          <table>
            <thead>
              <tr>
                <th>{labels.label}</th>
                {series.map((name, s) => (
                  <th key={s}>
                    <div>
                      <Input
                        label={`${labels.series} ${s + 1} ${labels.seriesName}`}
                        value={name}
                        disabled={isPie}
                        onChange={(next) => update({ series: form.series.map((n, i) => (i === s ? next : n)) })}
                      />
                      {!isPie && form.series.length > 1 && (
                        <Button label={`${labels.removeSeries} ${s + 1}`} icon={<Trash2 />} variant="ghost" onMouseDown={keep} onClick={() => removeSeries(s)} />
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
                    <Input label={`${labels.row} ${r + 1} ${labels.label.toLowerCase()}`} value={row.label} onChange={(label) => updateRow(r, { label })} />
                  </td>
                  {series.map((_, s) => (
                    <td key={s}>
                      <Input
                        label={`${labels.row} ${r + 1}, ${labels.series.toLowerCase()} ${s + 1}`}
                        type="number"
                        value={row.values[s] ?? ''}
                        onChange={(next) => updateRow(r, { values: row.values.map((v, i) => (i === s ? next : v)) })}
                      />
                    </td>
                  ))}
                  <td>
                    {form.rows.length > 1 && (
                      <Button label={`${labels.removeRow} ${r + 1}`} icon={<Trash2 />} variant="ghost" onMouseDown={keep}
                        onClick={() => update({ rows: form.rows.filter((_, i) => i !== r) })} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Dialog>
  )
}
