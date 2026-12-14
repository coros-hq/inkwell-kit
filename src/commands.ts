import { redo, redoDepth, undo, undoDepth } from '@codemirror/commands'
import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { chartBuilder } from './charts.js'
import { defaultTableSpec, tableBlock } from './tableSpec.js'
import { linkBuilder, linkRequest } from './linkDialog.js'
import { pickFiles } from './uploads.js'
import { applyBlockFormat, applyBulletColorFormat, applyColorFormat, applyInlineFormat, insertBlock } from './formatting.js'

// Everything the toolbar can do, so apps can build their own controls.

const inline = (prefix: string, suffix = prefix) => (view: EditorView) => applyInlineFormat(view, prefix, suffix)
const block = (prefix: string) => (view: EditorView) => applyBlockFormat(view, prefix)

export const COMMANDS = {
  bold: inline('**'),
  italic: inline('_'),
  underline: inline('<u>', '</u>'),
  strikethrough: inline('~~'),
  code: inline('`'),
  heading1: block('# '),
  heading2: block('## '),
  heading3: block('### '),
  bulletList: block('- '),
  numberedList: block('1. '),
  todoList: block('- [ ] '),
  quote: block('> '),
  table: (view: EditorView) => insertBlock(view, '| Column 1 | Column 2 |\n| -------- | -------- |\n| Cell     | Cell     |'),
  codeBlock: (view: EditorView) => insertBlock(view, '```\n\n```', 4),
  dataTable: (view: EditorView) => insertBlock(view, tableBlock(defaultTableSpec())),
  chart: (view: EditorView) => {
    const at = view.state.selection.main.head
    view.state.facet(chartBuilder)({ from: at, to: at })
  },
  link: (view: EditorView) => view.state.facet(linkBuilder)(linkRequest(view.state)),
  image: (view: EditorView) => pickFiles(view, 'image/*'),
  file: (view: EditorView) => pickFiles(view),
  undo: (view: EditorView) => { undo(view); view.focus() },
  redo: (view: EditorView) => { redo(view); view.focus() },
  /** The color is a name such as `red`, or null to remove it. */
  highlight: (view: EditorView, color?: string | null) => applyColorFormat(view, 'highlight', color ?? null),
  textColor: (view: EditorView, color?: string | null) => applyColorFormat(view, 'text', color ?? null),
  bulletColor: (view: EditorView, color?: string | null) => applyBulletColorFormat(view, color ?? null),
} satisfies Record<string, (view: EditorView, color?: string | null) => void>

export type CommandId = keyof typeof COMMANDS

export function runCommand(view: EditorView, id: CommandId, color?: string | null) {
  if (view.state.readOnly) return
  const command: (view: EditorView, color?: string | null) => void = COMMANDS[id]
  command(view, color)
}

export interface EditorSnapshot {
  /** Formats at the caret, e.g. `active.bold`. */
  active: Partial<Record<CommandId, boolean>>
  hasSelection: boolean
  canUndo: boolean
  canRedo: boolean
}

export const EMPTY_SNAPSHOT: EditorSnapshot = { active: {}, hasSelection: false, canUndo: false, canRedo: false }

const NODE_FORMATS: Record<string, CommandId> = {
  StrongEmphasis: 'bold', Emphasis: 'italic', Strikethrough: 'strikethrough', InlineCode: 'code',
}
const LINE_FORMATS: [RegExp, CommandId][] = [
  [/^\s*# /, 'heading1'], [/^\s*## /, 'heading2'], [/^\s*### /, 'heading3'],
  [/^\s*[-*+] \[[ xX]\] /, 'todoList'], [/^\s*[-*+] (?!\[[ xX]\] )/, 'bulletList'],
  [/^\s*\d+[.)] /, 'numberedList'], [/^\s*> /, 'quote'],
]

export function editorSnapshot(state: EditorState): EditorSnapshot {
  const { head, empty } = state.selection.main
  const active: EditorSnapshot['active'] = {}
  for (const side of [-1, 1] as const) {
    for (let node: { name: string; parent: any } | null = syntaxTree(state).resolveInner(head, side); node; node = node.parent) {
      const id = NODE_FORMATS[node.name]
      if (id) active[id] = true
    }
  }
  const line = state.doc.lineAt(head)
  for (const [pattern, id] of LINE_FORMATS) if (pattern.test(line.text)) active[id] = true
  const offset = head - line.from
  for (const match of line.text.matchAll(/<u>.*?<\/u>/g)) {
    if (offset > match.index && offset < match.index + match[0].length) active.underline = true
  }
  return { active, hasSelection: !empty, canUndo: undoDepth(state) > 0, canRedo: redoDepth(state) > 0 }
}

export const sameSnapshot = (a: EditorSnapshot, b: EditorSnapshot) =>
  a.hasSelection === b.hasSelection && a.canUndo === b.canUndo && a.canRedo === b.canRedo &&
  Object.keys(a.active).join() === Object.keys(b.active).join()
