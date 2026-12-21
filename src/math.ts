import { syntaxTree } from '@codemirror/language'
import { Decoration, WidgetType, type DecorationSet } from '@codemirror/view'
import type { EditorState, Range } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { overlapsAny, overlapsSelection, selectionAwareField, type SelectionSpan } from './tables.js'

// Math renders in place and shows its source while the caret touches it:
//   inline  $E = mc^2$
//   block   $$ ... $$   (may span lines)
//   fenced  ```math / ```latex / ```tex / ```katex
// Line breaks can only be replaced by state decorations, hence a field and not a plugin.

const MATH_FENCE_LANGS = new Set(['math', 'latex', 'tex', 'katex'])

type Katex = typeof import('katex').default

// KaTeX and its fonts are the heaviest part of the package, so they load on the first formula.
let katex: Katex | undefined
let loading: Promise<Katex | undefined> | undefined
const loadKatex = () =>
  (loading ??= Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(
    ([module]) => (katex = module.default),
    () => { loading = undefined; return undefined },
  ))

class KatexWidget extends WidgetType {
  constructor(readonly tex: string, readonly display: boolean) { super() }

  eq(other: KatexWidget) {
    return other.tex === this.tex && other.display === this.display
  }

  private draw(el: HTMLElement) {
    if (!katex) { el.textContent = this.tex; return }
    try {
      katex.render(this.tex, el, {
        displayMode: this.display,
        throwOnError: false,
        output: 'htmlAndMathml',
        errorColor: 'currentColor',
      })
    } catch {
      el.textContent = this.tex
    }
  }

  toDOM(view: EditorView) {
    const el = document.createElement(this.display ? 'div' : 'span')
    el.className = this.display ? 'cm-math cm-math-block' : 'cm-math cm-math-inline'
    el.setAttribute('aria-label', this.tex)
    // Formulas read left to right, even inside right-to-left text.
    el.dir = 'ltr'
    this.draw(el)
    if (!katex) {
      // The source shows until KaTeX arrives.
      void loadKatex().then(() => {
        if (!katex || !el.isConnected) return
        this.draw(el)
        view.requestMeasure()
      })
    }
    return el
  }

  // Clicks fall through so the caret lands in the source and reveals it.
  ignoreEvent() { return false }
}

// Built at runtime: lookbehind is a SyntaxError on WebKit < 16.4 and would break the whole bundle.
function inlineRegExp(): RegExp {
  try {
    return new RegExp('(?<![\\\\$])\\$(?!\\s)((?:\\\\\\$|[^$\\n])+?)(?<![\\s\\\\])\\$(?![\\d$])', 'g')
  } catch {
    return new RegExp('\\$(?!\\s)((?:\\\\\\$|[^$\\n])+?)\\$(?![\\d$])', 'g')
  }
}

function buildMathDecorations(state: EditorState, spans: SelectionSpan[]): DecorationSet {
  const decorations = findMath(state, spans)
  // Printing cannot wait for an import, so KaTeX is fetched as soon as the document has a formula anywhere.
  if (spans.length) void loadKatex()
  return decorations
}

function findMath(state: EditorState, spans: SelectionSpan[]): DecorationSet {
  const doc = state.doc
  const decos: Range<Decoration>[] = []
  // Code is never math. Ranges stay sorted and un-nested for overlapsAny's binary search.
  const codeRanges: Array<[number, number]> = []
  const fenceRanges: Array<[number, number]> = []

  syntaxTree(state).iterate({
    enter: (node) => {
      if (node.name === 'InlineCode' || node.name === 'CodeBlock' || node.name === 'CodeText') {
        codeRanges.push([node.from, node.to])
        return false
      }
      if (node.name !== 'FencedCode') return
      const first = doc.lineAt(node.from)
      const info = first.text.replace(/^\s*(`{3,}|~{3,})/, '').trim().toLowerCase()
      if (!MATH_FENCE_LANGS.has(info)) {
        codeRanges.push([node.from, node.to])
        return false
      }
      fenceRanges.push([node.from, node.to])
      spans.push([node.from, node.to])
      if (overlapsSelection(state, node.from, node.to)) return
      const last = doc.lineAt(node.to)
      const innerFrom = first.to + 1
      const innerTo = last.number > first.number ? last.from - 1 : node.to
      const tex = innerFrom < innerTo ? doc.sliceString(innerFrom, innerTo).trim() : ''
      if (!tex) return
      decos.push(Decoration.replace({ widget: new KatexWidget(tex, true), block: true }).range(node.from, node.to))
    },
  })

  const text = doc.toString()
  if (!text.includes('$')) return Decoration.set(decos, true)
  const skip = (from: number, to: number) => overlapsAny(codeRanges, from, to) || overlapsAny(fenceRanges, from, to)

  const blockRanges: Array<[number, number]> = []
  const blockRe = /\$\$([^]+?)\$\$/g
  let m: RegExpExecArray | null
  while ((m = blockRe.exec(text)) !== null) {
    const from = m.index
    const to = from + m[0].length
    const tex = m[1].trim()
    if (!tex || skip(from, to)) continue
    blockRanges.push([from, to])
    spans.push([from, to])
    if (overlapsSelection(state, from, to)) continue
    decos.push(Decoration.replace({ widget: new KatexWidget(tex, true), block: true }).range(from, to))
  }

  const inlineRe = inlineRegExp()
  while ((m = inlineRe.exec(text)) !== null) {
    const from = m.index
    const to = from + m[0].length
    const tex = m[1].trim()
    if (!tex || skip(from, to) || overlapsAny(blockRanges, from, to)) continue
    spans.push([from, to])
    if (overlapsSelection(state, from, to)) continue
    decos.push(Decoration.replace({ widget: new KatexWidget(tex, false) }).range(from, to))
  }

  return Decoration.set(decos, true)
}

export const mathPreviewField = selectionAwareField(buildMathDecorations)
