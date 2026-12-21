import { cellDisplay, type TableSpec } from './tableSpec.js'

// The text of a data table, cell by cell, as Copy as Markdown and the remark plugin both read it.
// Pure: no React, no DOM, no parser.

export interface TableGrid { title: string; head: string[]; right: boolean[]; body: string[][] }

const oneLine = (s: string) => s.replace(/\r\n|\r|\n/g, ' ')

export function tableGrid(spec: TableSpec, untitled: string): TableGrid {
  const { columns } = spec
  return {
    title: oneLine(spec.title ?? ''),
    head: columns.map((c) => c.name || untitled),
    right: columns.map((c) => c.type === 'number'),
    body: spec.rows.map((row) =>
      columns.map((c) => {
        const v = row.cells[c.id]
        return c.type === 'checkbox' ? (v === true ? '☑' : '☐') : cellDisplay(c, v)
      }),
    ),
  }
}
