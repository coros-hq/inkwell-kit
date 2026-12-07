import { Facet, type EditorState, type Range } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view'
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Chart } from './Chart.js'
import { overlapsSelection, selectionAwareField, type SelectionSpan } from './tables.js'

/** A request to open the chart builder. With `source`, `from`–`to` is the block being edited. */
export interface ChartRequest {
  from: number
  to: number
  source?: string
}

export const chartBuilder = Facet.define<(request: ChartRequest) => void, (request: ChartRequest) => void>({
  combine: (values) => values[0] ?? (() => {}),
})

interface ChartBlock { from: number; to: number; source: string }

/** Every closed ```chart fence in the document. */
function chartBlocks(state: EditorState): ChartBlock[] {
  const blocks: ChartBlock[] = []
  syntaxTree(state).iterate({
    enter: (node) => {
      if (node.name !== 'FencedCode') return
      const first = state.doc.lineAt(node.from)
      const last = state.doc.lineAt(node.to)
      // Fences inside a quote keep their `>` marks, which would corrupt the JSON.
      if (!/^\s*(`{3,}|~{3,})\s*chart\s*$/i.test(first.text)) return
      // While the closing fence is missing the block runs to the end of the document.
      if (last.number === first.number || !/^\s*(`{3,}|~{3,})\s*$/.test(last.text)) return
      const source = state.sliceDoc(first.to + 1, Math.max(first.to + 1, last.from - 1)).trim()
      if (source) blocks.push({ from: first.from, to: last.to, source })
    },
  })
  return blocks
}

class ChartWidget extends WidgetType {
  private root: Root | null = null
  private observer: ResizeObserver | null = null

  constructor(readonly source: string, readonly readOnly: boolean) { super() }

  // Position is left out so typing above a chart doesn't remount it.
  eq(other: ChartWidget) {
    return other.source === this.source && other.readOnly === this.readOnly
  }

  get estimatedHeight() { return 360 }

  toDOM(view: EditorView) {
    const el = document.createElement('div')
    // Padding, not margin: CodeMirror measures the widget's own box.
    el.className = 'cm-chart-block'
    const block = () => {
      const at = view.posAtDOM(el)
      return chartBlocks(view.state).find((b) => b.from <= at && at <= b.to)
    }
    const onShowSource = () => {
      const found = block()
      if (!found) return
      view.dispatch({ selection: { anchor: found.from }, scrollIntoView: true })
      view.focus()
    }
    const onEdit = () => {
      const found = block()
      if (found) view.state.facet(chartBuilder)(found)
    }
    this.root = createRoot(el)
    this.root.render(createElement(Chart, {
      source: this.source,
      ...(this.readOnly ? {} : { onEdit, onShowSource }),
    }))
    // The height changes without an editor transaction (first paint, "Show data").
    if (typeof ResizeObserver !== 'undefined') {
      this.observer = new ResizeObserver(() => view.requestMeasure())
      this.observer.observe(el)
    }
    return el
  }

  destroy() {
    this.observer?.disconnect()
    const root = this.root
    this.root = null
    // React cannot unmount synchronously while it is rendering.
    if (root) queueMicrotask(() => root.unmount())
  }

  // The widget has its own controls; CodeMirror must not also move the caret.
  ignoreEvent() { return true }
}

function buildChartDecorations(state: EditorState, spans: SelectionSpan[]): DecorationSet {
  const decos: Range<Decoration>[] = []
  for (const { from, to, source } of chartBlocks(state)) {
    spans.push([from, to])
    // The source shows while the caret is inside the block.
    if (!state.readOnly && overlapsSelection(state, from, to)) continue
    decos.push(Decoration.replace({ widget: new ChartWidget(source, state.readOnly), block: true }).range(from, to))
  }
  return Decoration.set(decos, true)
}

export const chartPreviewField = selectionAwareField(buildChartDecorations)
