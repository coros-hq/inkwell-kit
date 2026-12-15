import { parser } from '@lezer/markdown'
import { cellDisplay, parseTableSpec, type TableSpec } from './tableSpec.js'

// A data table as a GFM pipe table, for pasting where the editor is not. Pure: no React, no DOM.
// The Sum row is left out, because it is derived from the cells above it.

export interface TableMarkdownOptions {
  /** Header text for a column with no name. */
  untitledColumn?: string
}

interface Grid { title: string; head: string[]; right: boolean[]; body: string[][] }

const oneLine = (s: string) => s.replace(/\r\n|\r|\n/g, ' ')

function grid(spec: TableSpec, untitled: string): Grid {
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

const mdCell = (s: string) => s.replace(/\|/g, '\\|').replace(/\r\n|\r|\n/g, '<br>')
const htmlCell = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r\n|\r|\n/g, '<br>')

/** The table as GFM, with its title as a bold first line. Empty when there are no columns. */
export function tableSpecToMarkdown(spec: TableSpec, { untitledColumn = 'Untitled' }: TableMarkdownOptions = {}): string {
  if (!spec.columns.length) return ''
  const { title, head, right, body } = grid(spec, untitledColumn)
  const line = (cells: string[]) => `| ${cells.map(mdCell).join(' | ')} |`
  return [
    ...(title ? [`**${title}**`, ''] : []),
    line(head),
    `| ${right.map((r) => (r ? '---:' : '---')).join(' | ')} |`,
    ...body.map(line),
  ].join('\n')
}

/** The same table as an HTML `<table>`, for pasting into Word, Docs or Notion. */
export function tableSpecToHtml(spec: TableSpec, { untitledColumn = 'Untitled' }: TableMarkdownOptions = {}): string {
  if (!spec.columns.length) return ''
  const { title, head, right, body } = grid(spec, untitledColumn)
  const row = (tag: string, cells: string[]) =>
    `<tr>${cells.map((c, i) => `<${tag}${right[i] ? ' style="text-align:right"' : ''}>${htmlCell(c)}</${tag}>`).join('')}</tr>`
  return `${title ? `<p><strong>${htmlCell(title)}</strong></p>` : ''}<table><thead>${row('th', head)}</thead><tbody>${body.map((r) => row('td', r)).join('')}</tbody></table>`
}

/** Reads the JSON inside a ```table fence. Returns an empty string, not an error, when it cannot be read. */
export function dataTableToMarkdown(source: string, options?: TableMarkdownOptions): string {
  const parsed = parseTableSpec(source)
  return 'spec' in parsed ? tableSpecToMarkdown(parsed.spec, options) : ''
}

/**
 * The document with every ```table block replaced by its GFM table, for a place that does not know the block.
 * Nothing else changes. Blocks inside other fences are text there and stay as they are, as do blocks the
 * editor would not draw (inside a quote, unclosed, or with JSON it cannot read).
 */
export function toPortableMarkdown(doc: string, options?: TableMarkdownOptions): string {
  const edits: { from: number; to: number; text: string }[] = []
  parser.parse(doc).iterate({
    enter: (node) => {
      if (node.name !== 'FencedCode') return
      const start = doc.lastIndexOf('\n', node.from - 1) + 1
      const firstEnd = doc.indexOf('\n', node.from)
      const lastStart = doc.lastIndexOf('\n', node.to - 1) + 1
      const open = /^(\s*)(?:`{3,}|~{3,})\s*table\s*$/i.exec(doc.slice(start, firstEnd < 0 ? doc.length : firstEnd))
      if (!open || lastStart <= start || !/^\s*(`{3,}|~{3,})\s*$/.test(doc.slice(lastStart, node.to))) return
      const markdown = dataTableToMarkdown(doc.slice(firstEnd + 1, lastStart).trim(), options)
      if (markdown) edits.push({ from: start, to: node.to, text: markdown.replace(/^(?=.)/gm, open[1]) })
    },
  })
  return edits.reduceRight((out, e) => out.slice(0, e.from) + e.text + out.slice(e.to), doc)
}
