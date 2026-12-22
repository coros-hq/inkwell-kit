// ```table fences hold a small JSON spec: typed columns and rows of cell values.
//
//   ```table
//   {
//     "title": "Reading list",
//     "columns": [
//       { "id": "c1", "name": "Title", "type": "text" },
//       { "id": "c2", "name": "Status", "type": "select",
//         "options": [{ "id": "o1", "label": "Reading", "color": "blue" }] }
//     ],
//     "rows": [{ "id": "r1", "cells": { "c1": "Dune", "c2": "o1" } }]
//   }
//   ```
//
// Select cells store the option id, so renaming an option updates every row.

export type ColumnType = 'text' | 'number' | 'select' | 'checkbox' | 'date' | 'url'

export const COLUMN_TYPES: ColumnType[] = ['text', 'number', 'select', 'checkbox', 'date', 'url']

export interface SelectOption { id: string; label: string; color: string }
export type CellValue = string | number | boolean | null

export interface TableColumn {
  id: string
  name: string
  type: ColumnType
  width?: number
  options?: SelectOption[]
}

export interface TableRow { id: string; cells: Record<string, CellValue> }

export interface TableSpec {
  title?: string
  columns: TableColumn[]
  rows: TableRow[]
}

/** Option colors, matching the editor's highlight colors. */
export const PALETTE = [
  { name: 'gray', hex: '#8b8d98', rgb: '139 141 152' },
  { name: 'red', hex: '#e5484d', rgb: '229 72 77' },
  { name: 'orange', hex: '#f76b15', rgb: '247 107 21' },
  { name: 'yellow', hex: '#e5b400', rgb: '229 180 0' },
  { name: 'green', hex: '#30a46c', rgb: '48 164 108' },
  { name: 'blue', hex: '#3e63dd', rgb: '62 99 221' },
  { name: 'purple', hex: '#8e4ec6', rgb: '142 78 198' },
  { name: 'pink', hex: '#d6409f', rgb: '214 64 159' },
]

export const paletteColor = (name: string | undefined) => PALETTE.find((c) => c.name === name) ?? PALETTE[0]

export const newId = () => Math.random().toString(36).slice(2, 8)

export function parseTableSpec(raw: string): { spec: TableSpec } | { error: string } {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Invalid JSON' }
  }
  if (!data || typeof data !== 'object') return { error: 'Table spec must be an object' }
  const obj = data as Record<string, unknown>
  if (!Array.isArray(obj.columns)) return { error: 'Missing "columns" array' }

  const seen = new Set<string>()
  const unique = (id: unknown, used = seen) => {
    let out = typeof id === 'string' && id && !used.has(id) ? id : newId()
    while (used.has(out)) out = newId()
    used.add(out)
    return out
  }
  const asObject = (value: unknown) => (value && typeof value === 'object' ? value : {}) as Record<string, unknown>

  const columns = obj.columns.map((c, i): TableColumn => {
    const col = asObject(c)
    const type = COLUMN_TYPES.includes(col.type as ColumnType) ? (col.type as ColumnType) : 'text'
    const out: TableColumn = {
      id: unique(col.id),
      name: typeof col.name === 'string' ? col.name : `Column ${i + 1}`,
      type,
    }
    if (typeof col.width === 'number') out.width = col.width
    if (type === 'select') {
      out.options = (Array.isArray(col.options) ? col.options : []).map((o) => {
        const opt = asObject(o)
        return {
          id: typeof opt.id === 'string' && opt.id ? opt.id : newId(),
          label: typeof opt.label === 'string' ? opt.label : '',
          color: typeof opt.color === 'string' ? opt.color : 'gray',
        }
      })
    }
    return out
  })

  const rowIds = new Set<string>()
  const rows = (Array.isArray(obj.rows) ? obj.rows : []).map((r): TableRow => {
    const row = asObject(r)
    return { id: unique(row.id, rowIds), cells: asObject(row.cells) as Record<string, CellValue> }
  })

  const spec: TableSpec = { columns, rows }
  if (typeof obj.title === 'string' && obj.title) spec.title = obj.title
  return { spec }
}

/** One column and one row per line, so it diffs and hand-edits well. */
export function serializeTableSpec(spec: TableSpec): string {
  const lines = ['{']
  if (spec.title) lines.push(`  "title": ${JSON.stringify(spec.title)},`)
  lines.push('  "columns": [', spec.columns.map((c) => '    ' + JSON.stringify(c)).join(',\n'), '  ],')
  lines.push('  "rows": [', spec.rows.map((r) => '    ' + JSON.stringify(r)).join(',\n'), '  ]', '}')
  return lines.filter((l, i) => !(l === '' && lines[i - 1]?.endsWith('['))).join('\n')
}

export const tableBlock = (spec: TableSpec, indent = '') =>
  `${indent}\`\`\`table\n${serializeTableSpec(spec).replace(/^/gm, indent)}\n${indent}\`\`\``

export function defaultTableSpec(): TableSpec {
  const status = [
    { id: newId(), label: 'To do', color: 'gray' },
    { id: newId(), label: 'In progress', color: 'blue' },
    { id: newId(), label: 'Done', color: 'green' },
  ]
  return {
    columns: [
      { id: newId(), name: 'Name', type: 'text' },
      { id: newId(), name: 'Status', type: 'select', options: status },
      { id: newId(), name: 'Date', type: 'date' },
    ],
    rows: [1, 2, 3].map(() => ({ id: newId(), cells: {} })),
  }
}

export function cellDisplay(col: TableColumn, v: CellValue | undefined): string {
  if (v === null || v === undefined) return ''
  if (col.type === 'select') return col.options?.find((o) => o.id === v)?.label ?? ''
  return String(v)
}

const isEmpty = (v: CellValue | undefined) => v === null || v === undefined || v === ''

const collators = new Map<string | undefined, Intl.Collator>()
/**
 * Text order for a language: pinyin for `zh`, stroke count for `zh-Hant`, kana order for `ja`.
 * Without a language it is the runtime's own, as before. A tag the runtime rejects falls back to that.
 */
function collatorFor(locale?: string) {
  let found = collators.get(locale)
  if (!found) {
    const options = { numeric: true, sensitivity: 'base' } as const
    try { found = new Intl.Collator(locale, options) } catch { found = new Intl.Collator(undefined, options) }
    collators.set(locale, found)
  }
  return found
}

/**
 * Sorts one column. Empty cells stay last in both directions. `locale` is the document's language;
 * it only changes how text columns order non-Latin text (and the few Latin languages that differ).
 */
export function compareCells(col: TableColumn, a: CellValue | undefined, b: CellValue | undefined, dir: 1 | -1 = 1, locale?: string): number {
  if (isEmpty(a) || isEmpty(b)) return isEmpty(a) === isEmpty(b) ? 0 : isEmpty(a) ? 1 : -1
  const order =
    col.type === 'number' ? Number(a) - Number(b)
    : col.type === 'checkbox' ? Number(!!a) - Number(!!b)
    : collatorFor(locale).compare(cellDisplay(col, a), cellDisplay(col, b))
  return dir * order
}
