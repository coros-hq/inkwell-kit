import { ViewPlugin, Decoration, EditorView } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import type { Range } from '@codemirror/state'

// ─── ==Highlight== Mark Decoration ───────────────────────────────────────────

export const highlightMarkPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet

    constructor(view: EditorView) {
      this.decorations = buildHighlightDecorations(view)
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = buildHighlightDecorations(update.view)
      }
    }
  },
  { decorations: v => v.decorations }
)

export const COLOR_TAG_RE = /(<(mark|span) class="((?:hl|tc)-[a-z]+)">)[^<\n]*(<\/\2>)/g

function buildHighlightDecorations(view: EditorView): DecorationSet {
  const marks: Range<Decoration>[] = []
  const re = /==([^=\n]+)==/g

  for (const { from, to } of view.visibleRanges) {
    const text = view.state.doc.sliceString(from, to)
    let match
    re.lastIndex = 0
    while ((match = re.exec(text)) !== null) {
      const start = from + match.index
      const end = start + match[0].length
      marks.push(Decoration.mark({ class: 'cm-highlight-mark' }).range(start, end))
    }

    // <mark class="hl-red">…</mark> / <span class="tc-red">…</span>: tint the
    // inner text with the same class the preview uses, dim the tags.
    COLOR_TAG_RE.lastIndex = 0
    while ((match = COLOR_TAG_RE.exec(text)) !== null) {
      const start = from + match.index
      const openEnd = start + match[1].length
      const closeStart = start + match[0].length - match[4].length
      if (closeStart > openEnd) marks.push(Decoration.mark({ class: match[3] }).range(openEnd, closeStart))
      marks.push(Decoration.mark({ class: 'cm-color-tag' }).range(start, openEnd))
      marks.push(Decoration.mark({ class: 'cm-color-tag' }).range(closeStart, start + match[0].length))
    }
  }

  return Decoration.set(marks, true)
}
