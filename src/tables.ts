import { syntaxTree } from '@codemirror/language'
import { followText } from './direction.js'
import { ViewPlugin, Decoration, WidgetType, EditorView } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import { StateField } from '@codemirror/state'
import type { Range, EditorState } from '@codemirror/state'

export function overlapsSelection(state: EditorState, from: number, to: number): boolean {
  return state.selection.ranges.some(r => r.from <= to && r.to >= from)
}

/** Ranges are sorted and non-overlapping (document order), so a binary search finds an overlap. */
export function overlapsAny(ranges: Array<[number, number]>, from: number, to: number): boolean {
  let lo = 0, hi = ranges.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (ranges[mid][1] <= from) lo = mid + 1
    else hi = mid
  }
  return lo < ranges.length && ranges[lo][0] < to
}

// ─── Selection-aware live-preview fields ──────────────────────────────────────
// Live-preview widgets (math, charts, tables, …) swap back to source while the
// selection touches them. Rebuilding every field over the whole document on each
// cursor move is O(document) and made large notes sluggish, so each builder also
// reports the spans whose appearance depends on the selection, and a pure cursor
// move only rebuilds when the old or new selection touches one of them.

export type SelectionSpan = [number, number]

function selectionTouches(state: EditorState, spans: SelectionSpan[]): boolean {
  for (const r of state.selection.ranges) {
    if (overlapsAny(spans, r.from, r.to + 1) || overlapsAny(spans, r.from - 1, r.to)) return true
  }
  return false
}

export interface SelectionAwareValue { set: DecorationSet; spans: SelectionSpan[] }

export function selectionAwareField(build: (state: EditorState, spans: SelectionSpan[]) => DecorationSet) {
  const run = (state: EditorState): SelectionAwareValue => {
    const spans: SelectionSpan[] = []
    const set = build(state, spans)
    return { set, spans: spans.sort((a, b) => a[0] - b[0]) }
  }
  return StateField.define<SelectionAwareValue>({
    create: run,
    update: (value, tr) => {
      // The tree can also change with no edit: far below the viewport it is parsed in the background.
      if (tr.docChanged || tr.startState.readOnly !== tr.state.readOnly || syntaxTree(tr.state) !== syntaxTree(tr.startState)) return run(tr.state)
      if (tr.selection && (selectionTouches(tr.startState, value.spans) || selectionTouches(tr.state, value.spans))) {
        return run(tr.state)
      }
      return value
    },
    provide: (f) => EditorView.decorations.from(f, v => v.set),
  })
}

// ─── Markdown Table Plugin ────────────────────────────────────────────────────

function isTableRow(text: string): boolean {
  const t = text.trim()
  // Must start AND end with '|' and have at least one more '|' in between
  return t.startsWith('|') && t.endsWith('|') && t.length > 1
}

function isSeparatorRow(text: string): boolean {
  // Matches lines like: | --- | :--: | ---: |
  return /^\s*\|[\s|:\-]+\|\s*$/.test(text) && text.includes('-')
}

type TableLineType = 'header' | 'separator' | 'row-even' | 'row-odd'

// Lines that fall inside a fenced/indented code block — ASCII art in a code
// sample (box-drawing with "|" columns) reads as a table by pure regex, but
// it's literal code content and must be left alone.
type SyntaxNodeLike = { name: string; parent: SyntaxNodeLike | null }

function isInCodeBlock(state: EditorState, pos: number): boolean {
  for (let n = syntaxTree(state).resolveInner(pos, 1) as SyntaxNodeLike | null; n; n = n.parent) {
    if (n.name === 'FencedCode' || n.name === 'CodeBlock') return true
  }
  return false
}

// Only the viewport is classified (plus whole table blocks that straddle its
// edges, so header/separator/zebra parity is computed from the block's real
// start). Scanning the entire document on every edit made large notes lag.
function buildTableDecorations(view: EditorView): DecorationSet {
  const decs: Range<Decoration>[] = []
  const { state } = view
  const doc = state.doc
  const totalLines = doc.lines
  const emitted = new Set<number>()

  const isRow = (n: number) => {
    const line = doc.line(n)
    // Resolve at the first non-blank char: an indented code block's node starts after its indent.
    return isTableRow(line.text) && !isInCodeBlock(state, line.from + line.text.length - line.text.trimStart().length)
  }

  const emit = (lineNum: number, type: TableLineType) => {
    const line = doc.line(lineNum)
    // Line-level background decoration
    const cls =
      type === 'header' ? 'cm-table-header' :
        type === 'separator' ? 'cm-table-separator' :
          type === 'row-even' ? 'cm-table-row-even' :
            'cm-table-row-odd'
    decs.push(Decoration.line({ attributes: { class: cls } }).range(line.from))

    // Color each '|' pipe character (skip separator rows — dashes are the content)
    if (type !== 'separator') {
      const text = line.text
      const pipeMark = Decoration.mark({ class: 'cm-table-pipe' })
      for (let ci = 0; ci < text.length; ci++) {
        if (text[ci] === '|') {
          decs.push(pipeMark.range(line.from + ci, line.from + ci + 1))
        }
      }
    }
  }

  for (const { from, to } of view.visibleRanges) {
    const first = doc.lineAt(from).number
    const last = doc.lineAt(to).number
    const visible = (ln: number) => ln >= first && ln <= last && !emitted.has(ln)

    let i = first
    if (isRow(first)) while (i > 1 && isRow(i - 1)) i--

    while (i <= last) {
      if (!isRow(i)) { i++; continue }

      // Collect consecutive table-row lines as a block
      const blockLines: number[] = [i]
      i++
      while (i <= totalLines && isRow(i)) {
        blockLines.push(i)
        i++
      }

      // Find the first separator row within the block
      let sepIdx = -1
      for (let j = 0; j < blockLines.length; j++) {
        if (isSeparatorRow(doc.line(blockLines[j]).text)) { sepIdx = j; break }
      }

      const types = new Map<number, TableLineType>()
      const zebra = (fromIdx: number) => {
        let bodyIdx = 0
        for (let j = fromIdx; j < blockLines.length; j++) {
          types.set(blockLines[j], bodyIdx % 2 === 0 ? 'row-even' : 'row-odd')
          bodyIdx++
        }
      }
      if (sepIdx > 0) {
        // Standard GFM table: header(s) | separator | body rows
        for (let j = 0; j < sepIdx; j++) types.set(blockLines[j], 'header')
        types.set(blockLines[sepIdx], 'separator')
        zebra(sepIdx + 1)
      } else if (sepIdx === 0) {
        // Separator is the very first line (unusual)
        types.set(blockLines[0], 'separator')
        zebra(1)
      } else {
        // No separator — treat all as body rows
        zebra(0)
      }

      for (const [ln, type] of types) {
        if (visible(ln)) { emitted.add(ln); emit(ln, type) }
      }
    }
  }

  return Decoration.set(decs, true) // true = sort the array
}

export const tablePlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) { this.decorations = buildTableDecorations(view) }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildTableDecorations(update.view)
      }
    }
  },
  { decorations: v => v.decorations }
)

// ─── Table Live Preview (GFM tables) ──────────────────────────────────────────
// Same reveal model as math/chart: a GFM table renders as a real <table> in
// "Normal" mode and reverts to raw pipe source whenever the selection touches
// it. Clicking a cell drops the cursor into that cell's source text.

type TableAlign = 'left' | 'center' | 'right' | null

interface TableCell { text: string; from: number }
interface TableRow { cells: TableCell[] }

// Split a table row on unescaped '|' (outer pipes optional), keeping each
// cell's absolute doc offset so a click can map back to the source.
function splitTableRow(text: string, lineFrom: number): TableCell[] {
  const cells: TableCell[] = []
  let start = 0
  let end = text.length
  const lead = text.match(/^\s*\|/)
  if (lead) start = lead[0].length
  const trail = text.match(/\|\s*$/)
  if (trail && trail.index! >= start) end = trail.index!

  let cellStart = start
  for (let i = start; i <= end; i++) {
    if (i === end || (text[i] === '|' && text[i - 1] !== '\\')) {
      const raw = text.slice(cellStart, i)
      const leading = raw.length - raw.trimStart().length
      cells.push({ text: raw.trim(), from: lineFrom + cellStart + leading })
      cellStart = i + 1
    }
  }
  return cells
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Minimal inline markdown for cell content: code, bold, italic, strike, links.
function renderInlineCell(src: string): string {
  const codes: string[] = []
  let s = src.replace(/\\\|/g, '|').replace(/`([^`]+)`/g, (_, c) => {
    codes.push(`<code>${escapeHtml(c)}</code>`)
    return `\u0000${codes.length - 1}\u0000`
  })
  s = escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<strong>${a ?? b}</strong>`)
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/(^|[^\w_])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<span class="cm-md-table-link">$1</span>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => codes[Number(n)])
}

class TableWidget extends WidgetType {
  constructor(
    readonly source: string,
    readonly header: TableRow,
    readonly aligns: TableAlign[],
    readonly body: TableRow[],
  ) { super() }

  eq(other: TableWidget) {
    return other.source === this.source &&
      other.header.cells[0]?.from === this.header.cells[0]?.from
  }

  toDOM(view: EditorView) {
    const wrap = document.createElement('div')
    wrap.className = 'cm-md-table-wrap'
    followText(view, wrap)
    const table = document.createElement('table')
    table.className = 'cm-md-table'
    const cols = Math.max(this.header.cells.length, this.aligns.length)

    const makeRow = (row: TableRow, tag: 'th' | 'td') => {
      const tr = document.createElement('tr')
      for (let c = 0; c < cols; c++) {
        const cell = row.cells[c]
        const el = document.createElement(tag)
        const align = this.aligns[c]
        if (align) el.style.textAlign = align
        el.innerHTML = cell ? renderInlineCell(cell.text) : ''
        if (cell) {
          el.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return
            e.preventDefault()
            if (view.state.readOnly) return
            view.dispatch({ selection: { anchor: cell.from + cell.text.length } })
            view.focus()
          })
        }
        tr.appendChild(el)
      }
      return tr
    }

    const thead = document.createElement('thead')
    thead.appendChild(makeRow(this.header, 'th'))
    table.appendChild(thead)
    if (this.body.length) {
      const tbody = document.createElement('tbody')
      for (const row of this.body) tbody.appendChild(makeRow(row, 'td'))
      table.appendChild(tbody)
    }
    wrap.appendChild(table)
    return wrap
  }

  // Cells own their mousedown (mapping to exact source offsets).
  ignoreEvent() { return true }
}

function buildTablePreviewDecorations(state: EditorState, spans: SelectionSpan[]): DecorationSet {
  const doc = state.doc
  const decos: Range<Decoration>[] = []

  syntaxTree(state).iterate({
    enter: (node) => {
      if (node.name !== 'Table') return
      const firstLine = doc.lineAt(node.from)
      const lastLine = doc.lineAt(node.to)
      const from = firstLine.from
      const to = lastLine.to
      if (lastLine.number - firstLine.number < 1) return false
      spans.push([from, to])
      if (!state.readOnly && overlapsSelection(state, from, to)) return false

      const lines = []
      for (let n = firstLine.number; n <= lastLine.number; n++) lines.push(doc.line(n))
      // Lezer's GFM Table node guarantees line 2 is the delimiter row.
      const sepLine = lines[1]

      const aligns: TableAlign[] = splitTableRow(sepLine.text, sepLine.from).map(({ text }) => {
        const l = text.startsWith(':')
        const r = text.endsWith(':')
        return l && r ? 'center' : r ? 'right' : l ? 'left' : null
      })
      const header: TableRow = { cells: splitTableRow(lines[0].text, lines[0].from) }
      const body: TableRow[] = lines.slice(2)
        .filter(l => l.text.trim())
        .map(l => ({ cells: splitTableRow(l.text, l.from) }))

      decos.push(
        Decoration.replace({
          widget: new TableWidget(doc.sliceString(from, to), header, aligns, body),
          block: true,
        }).range(from, to),
      )
      return false
    },
  })

  return Decoration.set(decos, true)
}

export const tablePreviewField = selectionAwareField(buildTablePreviewDecorations)
