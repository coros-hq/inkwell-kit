import { syntaxTree } from '@codemirror/language'
import { followText } from './direction.js'
import type { EditorState, Range } from '@codemirror/state'
import { Decoration, type DecorationSet, type EditorView } from '@codemirror/view'
import { createElement, Fragment, useRef } from 'react'
import { DataTable } from './DataTable.js'
import { ReactWidget } from './portals.js'
import { overlapsSelection, selectionAwareField, type SelectionSpan } from './tables.js'

// A ```table fence renders as an editable table, and shows its JSON while the caret is inside.
// Edits are written straight back into the block's range.

interface Block { from: number; to: number; source: string; fence: string }

function dataTableBlocks(state: EditorState): Block[] {
  const blocks: Block[] = []
  syntaxTree(state).iterate({
    enter: (node) => {
      if (node.name !== 'FencedCode') return
      const first = state.doc.lineAt(node.from)
      const last = state.doc.lineAt(node.to)
      const open = /^(\s*)(`{3,}|~{3,})\s*table\s*$/i.exec(first.text)
      // Fences inside a quote keep their `>` marks, which would corrupt the JSON.
      if (!open || last.number === first.number || !/^\s*(`{3,}|~{3,})\s*$/.test(last.text)) return
      const source = state.sliceDoc(first.to + 1, Math.max(first.to + 1, last.from - 1)).trim()
      if (source) blocks.push({ from: first.from, to: last.to, source, fence: open[2] })
    },
  })
  return blocks
}

class DataTableWidget extends ReactWidget {
  protected tag = 'div' as const

  constructor(readonly source: string, readonly readOnly: boolean) { super() }

  // Position is left out so typing above a table doesn't remount it.
  eq(other: DataTableWidget) {
    return other.source === this.source && other.readOnly === this.readOnly
  }

  get estimatedHeight() { return 200 }

  toDOM(view: EditorView) {
    const element = super.toDOM(view)
    // Padding, not margin: CodeMirror measures the widget's own box.
    element.className = 'cm-data-table-block'
    followText(view, element)
    return element
  }

  render(view: EditorView) {
    return createElement(DataTableSlot, { source: this.source, readOnly: this.readOnly, view })
  }
}

/** The block is looked up when an edit happens, so its position is never stale. */
function DataTableSlot({ source, readOnly, view }: { source: string; readOnly: boolean; view: EditorView }) {
  const anchor = useRef<HTMLSpanElement>(null)
  const find = () => {
    const el = anchor.current?.closest<HTMLElement>('.cm-data-table-block')
    if (!el) return
    const at = view.posAtDOM(el)
    return dataTableBlocks(view.state).find((b) => b.from <= at && at <= b.to)
  }
  const table = createElement(DataTable, {
    source,
    ...(readOnly
      ? {}
      : {
          onChange: (next: string) => {
            const block = find()
            if (!block) return
            const indent = view.state.doc.lineAt(block.from).text.match(/^\s*/)![0]
            const insert = `${indent}${block.fence}table\n${next.replace(/^/gm, indent)}\n${indent}${block.fence}`
            view.dispatch({ changes: { from: block.from, to: block.to, insert } })
          },
          onEditAsText: () => {
            const block = find()
            if (!block) return
            view.dispatch({ selection: { anchor: block.from }, scrollIntoView: true })
            view.focus()
          },
        }),
  })
  return createElement(Fragment, null, createElement('span', { ref: anchor, hidden: true }), table)
}

function buildDecorations(state: EditorState, spans: SelectionSpan[]): DecorationSet {
  const decos: Range<Decoration>[] = []
  for (const { from, to, source } of dataTableBlocks(state)) {
    spans.push([from, to])
    if (!state.readOnly && overlapsSelection(state, from, to)) continue
    decos.push(Decoration.replace({ widget: new DataTableWidget(source, state.readOnly), block: true }).range(from, to))
  }
  return Decoration.set(decos, true)
}

export const dataTablePreviewField = selectionAwareField(buildDecorations)
