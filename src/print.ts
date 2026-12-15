import { ensureSyntaxTree, syntaxTree } from '@codemirror/language'
import { EditorSelection, type EditorState } from '@codemirror/state'
import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from '@codemirror/view'

// Printing needs three things CodeMirror does not do on its own.
//
// 1. Every line has to be in the DOM before the browser lays the page out. CodeMirror renders only the lines
//    near the viewport, and its own print handling (a matchMedia "change" listener) runs after Chromium has
//    already counted the pages, so a long document comes out cut short. `beforeprint` runs first.
// 2. In live mode the line with the caret shows raw markdown (`**bold**`). The caret is moved to a blank line
//    for the duration of the print and put back afterwards.
// 3. Page-break rules need something to select. A heading is not a block of its own in CodeMirror, so
//    heading lines, and the blank lines after them, get a class.

const HEADING = /^(ATXHeading[1-6]|SetextHeading[12])$/
const headingLine = Decoration.line({ class: 'cm-line-heading' })
// Blank lines are lines of their own. Without this a heading could keep its blank line and still be left behind.
const headingGap = Decoration.line({ class: 'cm-line-heading cm-line-heading-gap' })

function headingDecorations(view: EditorView): DecorationSet {
  const { doc } = view.state
  const marks = new Map<number, Decoration>()
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter: (node) => {
        if (!HEADING.test(node.name)) return
        const first = doc.lineAt(node.from).number
        const last = doc.lineAt(node.to).number
        for (let n = first; n <= last; n++) marks.set(doc.line(n).from, headingLine)
        for (let n = last + 1; n <= doc.lines && !doc.line(n).text.trim(); n++) marks.set(doc.line(n).from, headingGap)
        return false
      },
    })
  }
  return Decoration.set(Array.from(marks, ([at, deco]) => deco.range(at)).sort((a, b) => a.from - b.from))
}

/** A blank line outside any block, where a caret reveals nothing. */
function quietPosition(state: EditorState): number | null {
  const tree = syntaxTree(state)
  const from = state.doc.lineAt(state.selection.main.head).number
  for (let d = 0; d < state.doc.lines; d++) {
    for (const n of d ? [from - d, from + d] : [from]) {
      if (n < 1 || n > state.doc.lines) continue
      const line = state.doc.line(n)
      if (!line.text.trim() && tree.resolve(line.from, 1).name === 'Document') return line.from
    }
  }
  return null
}

class PrintPlugin {
  decorations: DecorationSet
  private saved: EditorSelection | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly win: Window | null
  private readonly query: MediaQueryList | null

  constructor(readonly view: EditorView) {
    this.decorations = headingDecorations(view)
    this.win = view.dom.ownerDocument.defaultView
    this.query = this.win?.matchMedia?.('print') ?? null
    // Capture phase: CodeMirror's own listener must not get there first.
    this.win?.addEventListener('beforeprint', this.start, true)
    this.win?.addEventListener('afterprint', this.stop, true)
    this.query?.addEventListener?.('change', this.onQuery)
  }

  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged || syntaxTree(update.state) !== syntaxTree(update.startState)) this.decorations = headingDecorations(update.view)
  }

  destroy() {
    this.win?.removeEventListener('beforeprint', this.start, true)
    this.win?.removeEventListener('afterprint', this.stop, true)
    this.query?.removeEventListener?.('change', this.onQuery)
    this.stop()
  }

  // Chromium's PDF export flips the print query off and on again before it paints, so only `afterprint` ends it.
  private onQuery = (event: MediaQueryListEvent) => { if (event.matches) this.start() }

  /** Renders the whole document and gets it ready to print. Undone by `afterprint`, or after ten seconds. */
  start = () => {
    const { view } = this
    if (this.saved) return
    // Far below the viewport the document may not be parsed yet, and tables, charts and blocks come from the parse.
    ensureSyntaxTree(view.state, view.state.doc.length, 5000)
    this.saved = view.state.selection
    // A browser that never sends afterprint would leave the caret moved.
    this.timer = setTimeout(this.stop, 10_000)
    const quiet = quietPosition(view.state)
    if (quiet !== null) view.dispatch({ selection: EditorSelection.cursor(quiet) })
    // CodeMirror's own "render everything" mode, which it otherwise enters too late. Not public API, so this
    // does nothing if it moves, and the document prints as far as it is rendered.
    const observer = (view as unknown as { observer?: { onPrint?: (event: { type: string; matches: boolean }) => void } }).observer
    observer?.onPrint?.({ type: 'change', matches: true })
  }

  private stop = () => {
    const { view, saved } = this
    if (!saved) return
    this.saved = null
    clearTimeout(this.timer)
    try { view.dispatch({ selection: saved }) } catch { /* the document changed meanwhile */ }
    view.requestMeasure()
  }
}

export const printSupport = ViewPlugin.fromClass(PrintPlugin, { decorations: (plugin) => plugin.decorations })

/**
 * Prints the document, after waiting for what loads late. The browser's own print command lays pages out at once,
 * so an image or a formula that was never on screen is not ready yet and prints as its alt text or its source.
 */
export async function printDocument(view: EditorView): Promise<void> {
  const win = view.dom.ownerDocument.defaultView
  if (!win) return
  view.plugin(printSupport)?.start()
  const loading = Array.from(view.dom.querySelectorAll('img')).filter((img) => !img.complete)
  await Promise.race([
    Promise.all([...loading.map((img) => img.decode().catch(() => {})), view.dom.ownerDocument.fonts?.ready]),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ])
  // One frame for React to commit the widgets it renders through portals.
  await new Promise((resolve) => requestAnimationFrame(resolve))
  win.print()
}
