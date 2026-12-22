import { syntaxTree } from '@codemirror/language'
import type { Extension, Range } from '@codemirror/state'
import { Decoration, type DecorationSet, Direction, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'

/** How the editor picks its text direction. */
export type TextDirection = 'auto' | 'ltr' | 'rtl'

export const isTextDirection = (value: unknown): value is TextDirection =>
  value === 'auto' || value === 'ltr' || value === 'rtl'

/** Anything but an exact `'ltr'` or `'rtl'` means `'auto'`, so a bad value from untyped code is harmless. */
export const resolveDir = (dir: unknown): TextDirection => (isTextDirection(dir) ? dir : 'auto')

const CODE_NODES = new Set(['FencedCode', 'CodeBlock'])
const ISOLATE_NODES = new Set(['InlineCode', 'URL', 'Autolink'])

// Latin-script URLs, paths and file names: always read left to right.
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>()\]]+/gi
const FILE_RE = /(?<![\w./\\-])(?:[\w-]+[/\\])*[\w-]+(?:\.[\w-]+)*\.(?:md|txt|pdf|png|jpe?g|gif|svg|webp|zip|json|csv|xlsx?|docx?|pptx?|mp[34]|mov|js|ts|tsx|jsx|css|html?|py|rs|go)\b/gi
const INLINE_MATH_RE = /(?<![\\$])\$(?!\s)[^$\n]+?(?<!\s)\$(?!\$)/g

const RTL_CHARS = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/

const ltrLine = Decoration.line({ attributes: { dir: 'ltr' } })
const rtlLine = Decoration.line({ attributes: { dir: 'rtl' } })

// What a line starts with before its words: quote marks, list and task markers, heading marks.
const MARKUP_PREFIX = /^[\s>]*(?:[-*+]|\d{1,9}[.)])?\s*(?:\[[ xX]\]\s)?\s*(?:#{1,6}\s)?/

/**
 * Direction of a line from its first letter, skipping markdown marks. The browser's own
 * `dir="auto"` would read the `x` of `- [x]` as the first strong character and flip an
 * Arabic task line to left-to-right in source mode. Null when there is no letter, so an
 * empty or numeric line keeps the direction of its surroundings.
 */
export function lineDirectionOf(text: string): 'ltr' | 'rtl' | null {
  const letter = /\p{L}/u.exec(text.slice(MARKUP_PREFIX.exec(text)![0].length))
  return letter ? (RTL_CHARS.test(letter[0]) ? 'rtl' : 'ltr') : null
}
const isolate = Decoration.mark({ class: 'cm-ltr-isolate', bidiIsolate: Direction.LTR })

function lineDecorations(view: EditorView): DecorationSet {
  const { state } = view
  const decos: Range<Decoration>[] = []
  const codeLines = new Set<number>()
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from, to,
      enter: (node) => {
        if (!CODE_NODES.has(node.name)) return
        const last = state.doc.lineAt(Math.min(node.to, state.doc.length)).number
        for (let n = state.doc.lineAt(node.from).number; n <= last; n++) codeLines.add(n)
        return false
      },
    })
    let pos = from
    while (pos <= to) {
      const line = state.doc.lineAt(pos)
      const dir = codeLines.has(line.number) ? 'ltr' : lineDirectionOf(line.text)
      if (dir) decos.push((dir === 'ltr' ? ltrLine : rtlLine).range(line.from))
      pos = line.to + 1
    }
  }
  return Decoration.set(decos, true)
}

function isolateRanges(view: EditorView): DecorationSet {
  const { state } = view
  const found: [number, number][] = []
  const inCode: [number, number][] = []
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from, to,
      enter: (node) => {
        if (CODE_NODES.has(node.name)) { inCode.push([node.from, node.to]); return false }
        if (ISOLATE_NODES.has(node.name)) { found.push([node.from, node.to]); return false }
      },
    })
    let pos = from
    while (pos <= to) {
      const line = state.doc.lineAt(pos)
      pos = line.to + 1
      // Only lines that can hold something worth isolating pay for the regexes.
      if (!/[:./\\$]/.test(line.text) || !RTL_CHARS.test(line.text)) continue
      for (const re of [URL_RE, FILE_RE, INLINE_MATH_RE]) {
        re.lastIndex = 0
        for (let m = re.exec(line.text); m; m = re.exec(line.text)) {
          // A trailing full stop or comma belongs to the sentence, not the URL.
          const text = re === URL_RE ? m[0].replace(/[.,;:!?'"،؛؟]+$/, '') : m[0]
          found.push([line.from + m.index, line.from + m.index + text.length])
        }
      }
    }
  }
  // Isolates must nest: sort, then drop any range that starts inside the previous one or inside code.
  found.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const decos: Range<Decoration>[] = []
  let end = -1
  for (const [from, to] of found) {
    if (from < end || to <= from || inCode.some(([a, b]) => from < b && to > a)) continue
    // Left-to-right text in a left-to-right line needs no isolate; leave English documents untouched.
    if (!RTL_CHARS.test(state.doc.lineAt(from).text)) continue
    decos.push(isolate.range(from, to))
    end = to
  }
  return Decoration.set(decos, true)
}

const lineDirection = ViewPlugin.fromClass(class {
  decorations: DecorationSet
  constructor(view: EditorView) { this.decorations = lineDecorations(view) }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged) this.decorations = lineDecorations(update.view)
  }
}, { decorations: (plugin) => plugin.decorations })

const isolates = ViewPlugin.fromClass(class {
  decorations: DecorationSet
  constructor(view: EditorView) { this.decorations = isolateRanges(view) }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged) this.decorations = isolateRanges(update.view)
  }
}, {
  decorations: (plugin) => plugin.decorations,
  provide: (plugin) => EditorView.bidiIsolatedRanges.of((view) => view.plugin(plugin)?.decorations ?? Decoration.none),
})

/** Lets a block widget pick its own direction from its text when the editor does so line by line. */
export function followText(view: EditorView, element: HTMLElement) {
  if (isAutoDirection(view)) element.dir = 'auto'
}

/** Whether `view` picks a direction for every line (as opposed to one for the whole editor). */
export const isAutoDirection = (view: EditorView) => view.state.facet(EditorView.perLineTextDirection)

/**
 * Direction handling for one `dir` mode.
 *
 * `auto`: every line takes the direction of its first letter (a `dir` attribute on the line,
 * which CodeMirror reads back as the computed `direction` for cursor movement). A line with
 * no letter inherits. Code lines are pinned to `ltr`. URLs, file names, inline code and inline math inside a line are
 * isolated as left-to-right runs, so they keep their order without disturbing the sentence.
 *
 * `ltr` / `rtl`: the editor takes the CSS direction of its root, which the component sets.
 * Code and the runs above are still isolated, so a forced RTL document keeps them readable.
 */
export function directionSupport(dir: TextDirection): Extension {
  return [
    EditorView.perLineTextDirection.of(dir === 'auto'),
    dir === 'auto' ? lineDirection : codeOnlyDirection,
    isolates,
  ]
}

const codeOnlyDirection = ViewPlugin.fromClass(class {
  decorations: DecorationSet
  constructor(view: EditorView) { this.decorations = codeLines(view) }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged) this.decorations = codeLines(update.view)
  }
}, { decorations: (plugin) => plugin.decorations })

function codeLines(view: EditorView): DecorationSet {
  const { state } = view
  const decos: Range<Decoration>[] = []
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from, to,
      enter: (node) => {
        if (!CODE_NODES.has(node.name)) return
        const last = state.doc.lineAt(Math.min(node.to, state.doc.length))
        for (let line = state.doc.lineAt(node.from); ; line = state.doc.line(line.number + 1)) {
          decos.push(ltrLine.range(line.from))
          if (line.number >= last.number) break
        }
        return false
      },
    })
  }
  return Decoration.set(decos, true)
}
