import type { EditorView } from '@codemirror/view'
import { EditorSelection, type EditorState, type Line } from '@codemirror/state'

// Shared inline/block markdown-toggling logic, used by both the floating
// toolbar (mouse) and the editor's own keymap (Cmd/Ctrl+B, +I, ...).

export function applyInlineFormat(view: EditorView, prefix: string, suffix: string) {
  const { state } = view
  const changes = state.changeByRange(range => {
    const selected = state.sliceDoc(range.from, range.to)

    // Toggle off if the selection itself is fully wrapped, e.g. "**bold**" selected whole
    if (selected.startsWith(prefix) && selected.endsWith(suffix) && selected.length >= prefix.length + suffix.length) {
      const inner = selected.slice(prefix.length, selected.length - suffix.length)
      return {
        changes: { from: range.from, to: range.to, insert: inner },
        range: EditorSelection.range(range.from, range.from + inner.length),
      }
    }

    // Toggle off if the markers sit just outside the selection/cursor, e.g. cursor
    // placed inside "**|bold|**" or "**|**" with nothing selected — the common case
    // when the button is clicked with no text highlighted.
    const before = state.sliceDoc(Math.max(0, range.from - prefix.length), range.from)
    const after = state.sliceDoc(range.to, Math.min(state.doc.length, range.to + suffix.length))
    if (before === prefix && after === suffix) {
      return {
        changes: [
          { from: range.from - prefix.length, to: range.from, insert: '' },
          { from: range.to, to: range.to + suffix.length, insert: '' },
        ],
        range: EditorSelection.range(range.from - prefix.length, range.to - prefix.length),
      }
    }

    const insert = prefix + selected + suffix
    return {
      changes: { from: range.from, to: range.to, insert },
      range: EditorSelection.range(range.from + prefix.length, range.from + prefix.length + selected.length),
    }
  })
  view.dispatch(changes)
  view.focus()
}

// Heading, quote, to-do, bullet or number at the start of a line.
const BLOCK_PREFIX_RE = /^(\s*)(#{1,6} |> |[-*+] \[[ xX]\] |[-*+] |\d+[.)] )?/
const blockKind = (prefix: string) => prefix.replace(/^\d+[.)]/, '1.').replace(/\[[xX]\]/, '[ ]')

/** Turns every selected line into this block type, or back to plain text if they all are already. */
export function applyBlockFormat(view: EditorView, prefix: string) {
  const { state } = view
  const lines = new Map<number, Line>()
  for (const range of state.selection.ranges) {
    const last = state.doc.lineAt(range.to).number
    for (let n = state.doc.lineAt(range.from).number; n <= last; n++) lines.set(n, state.doc.line(n))
  }
  // Blank lines inside a selection stay blank.
  const all = [...lines.values()]
  const targets = all.length > 1 ? all.filter((line) => line.text.trim()) : all
  const current = (line: Line) => BLOCK_PREFIX_RE.exec(line.text)!
  const remove = targets.every((line) => blockKind(current(line)[2] ?? '') === prefix)

  const changes = state.changes(targets.map((line, i) => {
    const [whole, indent] = current(line)
    const next = remove ? '' : prefix === '1. ' ? `${i + 1}. ` : prefix
    return { from: line.from + indent.length, to: line.from + whole.length, insert: next }
  }))
  view.dispatch({ changes, selection: state.selection.map(changes, 1) })
  view.focus()
}

/** Inserts a multi-line block on lines of its own. `cursor` is an offset inside the block. */
export function insertBlock(view: EditorView, text: string, cursor?: number) {
  const { head } = view.state.selection.main
  const line = view.state.doc.lineAt(head)
  const blank = !line.text.trim()
  const from = blank ? line.from : line.to
  const lead = blank ? '' : '\n\n'
  const insert = `${lead}${text}\n`
  view.dispatch({
    changes: { from, to: blank ? line.to : from, insert },
    selection: { anchor: from + lead.length + (cursor ?? text.length + 1) },
    scrollIntoView: true,
  })
  view.focus()
}

// ─── Colors ──────────────────────────────────────────────────────────────────
// Highlight and text color are inline HTML so they stay plain-text portable:
//   <mark class="hl-yellow">text</mark>   <span class="tc-red">text</span>
// The classes are defined in globals.css (palette in lib/palette.ts).

export type ColorKind = 'highlight' | 'text'

const COLOR_TAGS: Record<ColorKind, { tag: 'mark' | 'span'; prefix: 'hl' | 'tc' }> = {
  highlight: { tag: 'mark', prefix: 'hl' },
  text: { tag: 'span', prefix: 'tc' },
}

/** Wrap the selection in a color tag, swap the color if it's already wrapped
 *  in one of the same kind, or unwrap when `color` is null. */
export function applyColorFormat(view: EditorView, kind: ColorKind, color: string | null) {
  const { tag, prefix } = COLOR_TAGS[kind]
  const openRe = new RegExp(`<${tag} class="${prefix}-[a-z]+">`)
  const close = `</${tag}>`
  const open = (c: string) => `<${tag} class="${prefix}-${c}">`
  const { state } = view

  const spec = state.changeByRange(range => {
    const selected = state.sliceDoc(range.from, range.to)

    // Selection includes the tags themselves.
    const whole = selected.match(new RegExp(`^(<${tag} class="${prefix}-[a-z]+">)([\\s\\S]*)${close}$`))
    if (whole) {
      const inner = whole[2]
      const insert = color ? open(color) + inner + close : inner
      return { changes: { from: range.from, to: range.to, insert }, range: EditorSelection.range(range.from, range.from + insert.length) }
    }

    // Tags sit just outside the selection / cursor.
    const lineFrom = state.doc.lineAt(range.from).from
    const beforeText = state.sliceDoc(lineFrom, range.from)
    const openMatch = beforeText.match(new RegExp(`${openRe.source}$`))
    if (openMatch && state.sliceDoc(range.to, range.to + close.length) === close) {
      const openFrom = range.from - openMatch[0].length
      const changes = color
        ? [{ from: openFrom, to: range.from, insert: open(color) }]
        : [{ from: openFrom, to: range.from, insert: '' }, { from: range.to, to: range.to + close.length, insert: '' }]
      const shift = color ? open(color).length - openMatch[0].length : -openMatch[0].length
      return { changes, range: EditorSelection.range(range.from + shift, range.to + shift) }
    }

    if (!color) return { range }
    const o = open(color)
    return {
      changes: { from: range.from, to: range.to, insert: o + selected + close },
      range: EditorSelection.range(range.from + o.length, range.from + o.length + selected.length),
    }
  })
  view.dispatch(spec)
  view.focus()
}

// ─── Per-item bullet color ───────────────────────────────────────────────────
// Stored as an empty tag right after the list marker: `- <i class="bc-red"></i>item`.
// Hidden in the preview/live editor; the item's marker takes the color.

export const BULLET_TAG_RE = /^(\s*(?:[-*+]|\d+[.)])[ \t]+)(<i class="bc-([a-z]+)"><\/i>)?/
const TASK_RE = /^\s*(?:[-*+]|\d+[.)])[ \t]+\[[ xX]\]/

/** Color (or with null, reset) the marker of every list item the selection touches. */
export function applyBulletColorFormat(view: EditorView, color: string | null) {
  const { state } = view
  const changes: { from: number; to: number; insert: string }[] = []
  const done = new Set<number>()
  for (const r of state.selection.ranges) {
    const first = state.doc.lineAt(r.from).number
    const last = state.doc.lineAt(r.to).number
    for (let n = first; n <= last; n++) {
      if (done.has(n)) continue
      done.add(n)
      const line = state.doc.line(n)
      const m = line.text.match(BULLET_TAG_RE)
      if (!m || TASK_RE.test(line.text)) continue
      const at = line.from + m[1].length
      changes.push({ from: at, to: at + (m[2]?.length ?? 0), insert: color ? `<i class="bc-${color}"></i>` : '' })
    }
  }
  if (changes.length) view.dispatch({ changes })
  view.focus()
}

const LIST_LINE_RE = /^\s*(?:[-*+]|\d+(?:\.\d+)*[.)]?)\s/
const LIST_INDENT = '    '
// Numbered item: "1." at the top level, outline labels like "1.2" when nested.
const NUM_RE = /^([ \t]*)(\d+(?:\.\d+)*)(\.?)([ \t])/

const levelOf = (indent: string) => Math.floor(indent.replace(/\t/g, LIST_INDENT).length / LIST_INDENT.length)
const labelText = (label: string) => (label.includes('.') ? label : label + '.')
const nextLabel = (label: string) => {
  const parts = label.split('.')
  parts[parts.length - 1] = String(Number(parts[parts.length - 1]) + 1)
  return parts.join('.')
}

// Label for a numbered item placed at `level` directly after line `lineNo`'s predecessors.
function outlineLabel(state: EditorState, lineNo: number, level: number): string {
  for (let n = lineNo - 1; n >= 1; n--) {
    const m = NUM_RE.exec(state.doc.line(n).text)
    if (!m) { if (state.doc.line(n).text.trim() === '') continue; return '1' }
    const lv = levelOf(m[1])
    if (lv === level) return nextLabel(m[2])
    if (lv === level - 1) return `${m[2]}.1`
    if (lv < level - 1) break
  }
  return '1'
}

// Tab / Shift-Tab on bullet and numbered list lines nests or un-nests the item.
// Returns false when no selected line is a list item, so Tab falls through.
export function changeListIndent(view: EditorView, dir: 1 | -1): boolean {
  const { state } = view
  const lines: { from: number; text: string; no: number }[] = []
  let last = -1
  for (const r of state.selection.ranges) {
    const end = state.doc.lineAt(r.to).number
    for (let n = Math.max(state.doc.lineAt(r.from).number, last + 1); n <= end; n++) {
      const l = state.doc.line(n)
      lines.push({ from: l.from, text: l.text, no: n })
      last = n
    }
  }
  if (!lines.some(l => LIST_LINE_RE.test(l.text))) return false

  const single = lines.length === 1
  const changes = lines.flatMap((l): { from: number; to?: number; insert?: string }[] => {
    if (!LIST_LINE_RE.test(l.text)) return []
    const strip = /^(\t| {1,4})/.exec(l.text)
    if (dir === -1 && !strip) return []
    const num = NUM_RE.exec(l.text)
    if (single && num) {
      const level = Math.max(0, levelOf(num[1]) + dir)
      const label = outlineLabel(state, l.no, level)
      const indent = LIST_INDENT.repeat(level)
      return [{ from: l.from, to: l.from + num[0].length, insert: `${indent}${labelText(label)}${num[4]}` }]
    }
    return dir === 1 ? [{ from: l.from, insert: LIST_INDENT }] : [{ from: l.from, to: l.from + strip![0].length }]
  })
  if (changes.length) view.dispatch({ changes, userEvent: dir === 1 ? 'input.indent' : 'delete.dedent' })
  return true
}

// Enter on a nested outline item ("1.2 text") starts the next one ("1.3 "); an empty
// item is removed. Plain "1." items are left to the markdown keymap.
export function continueOutlineItem(view: EditorView): boolean {
  const { state } = view
  const sel = state.selection.main
  if (!sel.empty) return false
  const line = state.doc.lineAt(sel.head)
  const m = NUM_RE.exec(line.text)
  if (!m || !m[2].includes('.') || sel.head < line.from + m[0].length) return false
  if (line.text.slice(m[0].length).trim() === '') {
    view.dispatch({ changes: { from: line.from, to: line.to, insert: '' } })
    return true
  }
  const insert = `\n${m[1]}${nextLabel(m[2])}${m[3]}${m[4]}`
  view.dispatch({
    changes: { from: sel.head, insert },
    selection: { anchor: sel.head + insert.length },
    userEvent: 'input',
  })
  return true
}
