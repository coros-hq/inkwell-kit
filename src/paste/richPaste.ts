import { ensureSyntaxTree } from '@codemirror/language'
import { EditorSelection, type EditorState, type Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { editorConfig } from '../config.js'
import { resolveFeatures } from '../features.js'
import { isFilePaste } from './clipboard.js'
import { richPasteMarkdown } from './htmlToMarkdown.js'

// Pasting formatted text (Word, Google Docs, Notion, web pages) keeps its structure as markdown.
// Anything this does not take on falls through to the handlers after it and to CodeMirror's plain text paste.

/** Whether a position is in code, where pasted text is taken literally. */
function inCode(state: EditorState, pos: number): boolean {
  let hit = false
  ensureSyntaxTree(state, pos, 50)?.iterate({
    from: pos,
    to: pos,
    enter: (node) => {
      if (node.name === 'FencedCode' || node.name === 'CodeBlock') hit = true
      else if (node.name === 'InlineCode' && node.from < pos && pos < node.to) hit = true
    },
  })
  return hit
}

const STARTS_BLOCK = /^(#{1,6}\s|[-+]\s|\d+[.)]\s|>|\||```)/

/** Blocks have to start on a line of their own, and text after them has to start another. */
export function fitToLine(markdown: string, before: string, after: string): string {
  const multi = markdown.includes('\n')
  const head = before.trim() && (multi || STARTS_BLOCK.test(markdown)) ? '\n\n' : ''
  const tail = after.trim() && multi ? '\n\n' : ''
  return head + markdown + tail
}

export function richPaste(): Extension {
  // The paste event does not say which keys were down, so the key press is remembered.
  let plainAt = 0
  return EditorView.domEventHandlers({
    keydown: (event) => {
      if (event.shiftKey && (event.metaKey || event.ctrlKey) && (event.code === 'KeyV' || event.key.toLowerCase() === 'v')) plainAt = Date.now()
      return false
    },
    paste: (event, view) => {
      const { state } = view
      const features = resolveFeatures(state.facet(editorConfig)().features)
      const asPlain = Date.now() - plainAt < 1500
      plainAt = 0
      const data = event.clipboardData
      if (!features.richPaste || state.readOnly || asPlain || !data || isFilePaste(data)) return false
      const html = data.getData('text/html')
      if (!html) return false
      // The link handler before this one wraps a selection in a link.
      if (!state.selection.main.empty && /^(https?:\/\/|mailto:|xmpp:|www\.)/.test(data.getData('text/plain'))) return false
      if (state.selection.ranges.some((r) => inCode(state, r.from) || inCode(state, r.to))) return false
      const markdown = richPasteMarkdown(html, { math: features.math })
      if (!markdown) return false
      event.preventDefault()
      view.dispatch(state.update({
        ...state.changeByRange((range) => {
          const line = state.doc.lineAt(range.from)
          const end = state.doc.lineAt(range.to)
          const insert = fitToLine(markdown, state.sliceDoc(line.from, range.from), state.sliceDoc(range.to, end.to))
          return { changes: { from: range.from, to: range.to, insert }, range: EditorSelection.cursor(range.from + insert.length) }
        }),
        userEvent: 'input.paste',
        scrollIntoView: true,
      }))
      return true
    },
  })
}
