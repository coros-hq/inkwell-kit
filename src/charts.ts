import { Facet, type EditorState, type Range } from '@codemirror/state'
import { followText } from './direction.js'
import { syntaxTree } from '@codemirror/language'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import { createElement, Fragment, useMemo, useRef } from 'react'
import { parseChartSpec } from './chartSpec.js'
import { useEditorUI } from './components.js'
import { ReactWidget } from './portals.js'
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

class ChartWidget extends ReactWidget {
  protected tag = 'div' as const

  constructor(readonly source: string, readonly readOnly: boolean) { super() }

  // Position is left out so typing above a chart doesn't remount it.
  eq(other: ChartWidget) {
    return other.source === this.source && other.readOnly === this.readOnly
  }

  get estimatedHeight() { return 360 }

  toDOM(view: EditorView) {
    const element = super.toDOM(view)
    // Padding, not margin: CodeMirror measures the widget's own box.
    element.className = 'cm-chart-block'
    followText(view, element)
    return element
  }

  render(view: EditorView) {
    // The element is looked up at click time, so the position is never stale.
    const block = (target: Element) => {
      const el = target.closest<HTMLElement>('.cm-chart-block')
      if (!el) return
      const at = view.posAtDOM(el)
      return chartBlocks(view.state).find((b) => b.from <= at && at <= b.to)
    }
    return createElement(ChartSlot, {
      source: this.source,
      readOnly: this.readOnly,
      find: block,
      onShowSource: (found: ChartBlock) => {
        view.dispatch({ selection: { anchor: found.from }, scrollIntoView: true })
        view.focus()
      },
      onEdit: (found: ChartBlock) => view.state.facet(chartBuilder)(found),
    })
  }
}

interface ChartSlotProps {
  source: string
  readOnly: boolean
  find: (target: Element) => ChartBlock | undefined
  onShowSource: (block: ChartBlock) => void
  onEdit: (block: ChartBlock) => void
}

function ChartSlot({ source, readOnly, find, onShowSource, onEdit }: ChartSlotProps) {
  const { components: { Chart } } = useEditorUI()
  const anchor = useRef<HTMLSpanElement>(null)
  const parsed = useMemo(() => {
    try {
      return { spec: parseChartSpec(source), error: '' }
    } catch (e) {
      return { spec: null, error: (e as Error).message }
    }
  }, [source])
  const withBlock = (action: (block: ChartBlock) => void) => () => {
    const found = anchor.current && find(anchor.current)
    if (found) action(found)
  }
  return createElement(
    Fragment,
    null,
    createElement('span', { ref: anchor, hidden: true }),
    createElement(Chart, {
      ...parsed,
      source,
      ...(readOnly ? {} : { onEdit: withBlock(onEdit), onShowSource: withBlock(onShowSource) }),
    }),
  )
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
