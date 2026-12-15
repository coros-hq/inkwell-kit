import { syntaxTree } from '@codemirror/language'
import { ViewPlugin, Decoration, WidgetType, EditorView } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import type { Range } from '@codemirror/state'
import { iconSvg } from './menuIcons.js'
import { ALERT_TYPES, parseAlertType, type AlertType } from './alerts.js'
import { NOTE_REF_RE, WIKILINK_RE } from './links.js'
import { COLOR_TAG_RE } from './highlightMark.js'
import { createElement } from 'react'
import { editorConfig } from './config.js'
import { resolveFeatures } from './features.js'
import { resolveLabels } from './labels.js'
import { useEditorUI } from './components.js'
import { host, ReactWidget } from './portals.js'
import { mediaWidget } from './mediaWidget.js'

type SyntaxNodeLike = { name: string; parent: SyntaxNodeLike | null }

class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean, readonly from: number, readonly to: number) { super() }

  toDOM(view: EditorView) {
    const wrap = document.createElement('span')
    wrap.style.cssText = 'display:inline-flex;align-items:center;gap:4px;'

    const cb = document.createElement('input')
    cb.type = 'checkbox'
    cb.checked = this.checked
    cb.className = 'cm-task-checkbox'

    cb.addEventListener('mousedown', e => {
      e.preventDefault()
      if (view.state.readOnly) return
      const newText = this.checked ? '[ ]' : '[x]'
      view.dispatch({ changes: { from: this.from, to: this.to, insert: newText } })
    })
    // The document is the source of truth: never let the browser toggle the box.
    cb.addEventListener('click', e => e.preventDefault())

    wrap.appendChild(cb)
    return wrap
  }

  eq(other: CheckboxWidget) {
    return other.checked === this.checked && other.from === this.from
  }

  ignoreEvent() { return false }
}

function CheckboxSlot({ checked, disabled, onChange }: { checked: boolean; disabled: boolean; onChange: () => void }) {
  const { components: { Checkbox } } = useEditorUI()
  return createElement(Checkbox, { checked, disabled, onChange })
}

/** The task box drawn by the app's own component. */
class CustomCheckboxWidget extends ReactWidget {
  constructor(readonly checked: boolean, readonly from: number, readonly to: number, readonly readOnly: boolean) { super() }
  eq(other: CustomCheckboxWidget) {
    return other.checked === this.checked && other.from === this.from && other.readOnly === this.readOnly
  }
  toDOM(view: EditorView) {
    const element = super.toDOM(view)
    element.className = 'cm-task-slot'
    element.addEventListener('mousedown', (e) => e.preventDefault())
    return element
  }
  render(view: EditorView) {
    return createElement(CheckboxSlot, {
      checked: this.checked,
      disabled: this.readOnly,
      onChange: () => {
        if (!view.state.readOnly) view.dispatch({ changes: { from: this.from, to: this.to, insert: this.checked ? '[ ]' : '[x]' } })
      },
    })
  }
}

// ─── Obsidian [[wikilinks]] ───────────────────────────────────────────────────
// Styles `[[Target|alias]]` as a link. Off the active line the brackets and
// target are concealed so only the alias/target text shows; clicks are handled
// in MarkdownEditor (navigateToWikiLink).

function buildWikiLinkDecorations(view: EditorView): DecorationSet {
  const decos: Range<Decoration>[] = []
  const active = activeLineSet(view)
  const tree = syntaxTree(view.state)
  const { wikilinks } = resolveFeatures(view.state.facet(editorConfig)().features)
  for (const { from, to } of view.visibleRanges) {
    let pos = from
    while (pos <= to) {
      const line = view.state.doc.lineAt(pos)
      // Inkwell `[@Title](note://id)` references: already styled as links by
      // the highlighter; just add the pointer cursor (clickable off the active line).
      if (!active.has(line.number)) {
        const nre = new RegExp(NOTE_REF_RE.source, 'g')
        let nm: RegExpExecArray | null
        while ((nm = nre.exec(line.text))) {
          decos.push(Decoration.mark({ class: 'cm-noteref-link' }).range(line.from + nm.index, line.from + nm.index + nm[0].length))
        }
      }
      const re = new RegExp(WIKILINK_RE.source, 'g')
      let m: RegExpExecArray | null
      while (wikilinks && (m = re.exec(line.text))) {
        const start = line.from + m.index
        const end = start + m[0].length
        const inCode = ['InlineCode', 'FencedCode', 'CodeText', 'CodeBlock'].some(n => {
          for (let node: any = tree.resolveInner(start, 1); node; node = node.parent) if (node.name === n) return true
          return false
        })
        if (inCode) continue
        if (active.has(line.number)) {
          decos.push(Decoration.mark({ class: 'cm-wikilink' }).range(start, end))
        } else {
          const textStart = m[2] != null ? end - 2 - m[2].length : start + 2
          decos.push(Decoration.replace({}).range(start, textStart))
          decos.push(Decoration.mark({ class: 'cm-wikilink' }).range(textStart, end - 2))
          decos.push(Decoration.replace({}).range(end - 2, end))
        }
      }
      pos = line.to + 1
    }
  }
  return Decoration.set(decos, true)
}

export const wikiLinkPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) { this.decorations = buildWikiLinkDecorations(view) }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || update.selectionSet ||
          update.startState.readOnly !== update.state.readOnly) {
        this.decorations = buildWikiLinkDecorations(update.view)
      }
    }
  },
  { decorations: v => v.decorations }
)
// ─── Live markdown preview (Normal mode WYSIWYG) ─────────────────────────────
// Conceals the raw delimiter characters (#, **, ~~, `, >, [](url), list marks)
// so the note reads as formatted text with no visible markdown — the styling
// itself comes from inkwellKitHighlightStyle above, which already tags the
// remaining text as heading/strong/emphasis/etc. Marks on the line the cursor
// is currently on are revealed so they stay editable, matching the standard
// "live preview" pattern (Obsidian, Typora).

// Delimiters hidden outright wherever they appear (inline marks only — the
// fenced-code ``` fence reuses the "CodeMark" node name but is handled as a
// block below, so it's excluded here rather than added to this set).
const CONCEALED_MARK_NODES = new Set([
  'HeaderMark',
  'EmphasisMark',
  'StrikethroughMark',
  'QuoteMark',
])

class BulletWidget extends WidgetType {
  constructor(readonly color: string = '') { super() }
  eq(other: BulletWidget) { return other.color === this.color }
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-bullet-dot' + (this.color ? ` bc-${this.color}` : '')
    span.textContent = '•'
    return span
  }
  ignoreEvent() { return false }
}

// Renders an ordered-list number ("1.", "2)") in the body text colour instead
// of the muted syntax-mark style it would otherwise inherit.
class OrderedMarkWidget extends WidgetType {
  constructor(readonly text: string, readonly color: string = '') { super() }
  eq(other: OrderedMarkWidget) { return other.text === this.text && other.color === this.color }
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-ordered-mark' + (this.color ? ` bc-${this.color}` : '')
    span.textContent = this.text
    return span
  }
  ignoreEvent() { return false }
}

// Replaces a `---` / `***` / `___` thematic-break line with a rendered rule.
// Revealed as raw text on the active line, like every other conceal here.
// `> [!NOTE]` → the alert's icon + label, standing in for the raw marker on
// the alert's first line (shown again while the caret is on that line).
const ALERT_LINE_RE = /^([ \t]*>[ \t]?)(\[!(note|tip|important|warning|caution)\])([ \t]*)(.*)$/i

class AlertTitleWidget extends WidgetType {
  constructor(readonly type: AlertType, readonly label: string) { super() }
  eq(other: AlertTitleWidget) { return other.type === this.type && other.label === this.label }
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-alert-title'
    span.innerHTML = iconSvg(`ikalert${this.type}`, 16)
    if (this.label) span.append(this.label)
    else span.style.marginRight = '0.45rem'
    return span
  }
  ignoreEvent() { return false }
}

class HorizontalRuleWidget extends WidgetType {
  eq() { return true }
  toDOM() {
    const span = document.createElement('span')
    span.className = 'cm-hr'
    return span
  }
  ignoreEvent() { return false }
}

/** The text of a fenced block, without the fence lines. */
function codeIn(view: EditorView, from: number, to: number): string {
  const doc = view.state.doc
  const first = doc.lineAt(Math.min(from, doc.length)).number
  const last = doc.lineAt(Math.min(to, doc.length)).number
  const lines: string[] = []
  for (let l = first + 1; l <= last; l++) {
    const text = doc.line(l).text
    if (l === last && /^\s*(`{3,}|~{3,})\s*$/.test(text)) break
    lines.push(text)
  }
  return lines.join('\n')
}

function CodeActionsSlot({ language, getCode }: { language: string; getCode: () => string }) {
  const { components: { CodeBlockActions } } = useEditorUI()
  return createElement(CodeBlockActions, { language, getCode })
}

class CustomCodeActionsWidget extends ReactWidget {
  constructor(readonly from: number, readonly to: number, readonly language: string) { super() }
  eq(other: CustomCodeActionsWidget) {
    return other.from === this.from && other.to === this.to && other.language === this.language
  }
  toDOM(view: EditorView) {
    const element = super.toDOM(view)
    element.className = 'cm-code-actions'
    element.addEventListener('mousedown', (e) => e.preventDefault())
    return element
  }
  render(view: EditorView) {
    return createElement(CodeActionsSlot, { language: this.language, getCode: () => codeIn(view, this.from, this.to) })
  }
}

// "Copy" button pinned to the top-right of a fenced code block. Reads the code
// from the document at click time (fence lines excluded) so it never goes stale.
class CodeCopyWidget extends WidgetType {
  constructor(readonly from: number, readonly to: number, readonly label: string, readonly copied: string) { super() }
  eq(other: CodeCopyWidget) { return other.from === this.from && other.to === this.to && other.label === this.label }
  toDOM(view: EditorView) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'cm-code-copy'
    btn.textContent = this.label
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault()
      e.stopPropagation()
      void navigator.clipboard.writeText(codeIn(view, this.from, this.to))
      btn.textContent = this.copied
      setTimeout(() => { btn.textContent = this.label }, 2000)
    })
    return btn
  }
  ignoreEvent() { return true }
}

function activeLineSet(view: EditorView): Set<number> {
  const lines = new Set<number>()
  // Read-only: nothing is being edited, so keep every mark concealed.
  if (view.state.readOnly) return lines
  for (const range of view.state.selection.ranges) {
    const fromLine = view.state.doc.lineAt(range.from).number
    const toLine = view.state.doc.lineAt(range.to).number
    for (let l = fromLine; l <= toLine; l++) lines.add(l)
  }
  return lines
}

// Applies a class to every line spanned by a block node (fenced code,
// blockquote) so it reads as a distinct block rather than plain paragraph
// text — mirrors what the rendered preview already does for the same nodes.
function decorateBlockLines(
  view: EditorView,
  decos: Range<Decoration>[],
  from: number,
  to: number,
  className: string,
  firstClass?: string,
  lastClass?: string,
) {
  const startLine = view.state.doc.lineAt(from).number
  const endLine = view.state.doc.lineAt(to).number
  for (let l = startLine; l <= endLine; l++) {
    const line = view.state.doc.line(l)
    const extra = l === startLine ? firstClass : l === endLine ? lastClass : undefined
    const cls = extra ? `${className} ${extra}` : className
    decos.push(Decoration.line({ attributes: { class: cls } }).range(line.from))
  }
}

function buildLiveMarkdownDecorations(view: EditorView): DecorationSet {
  const decos: Range<Decoration>[] = []
  const alertMarkers: [number, number][] = []
  const activeLines = activeLineSet(view)
  const config = view.state.facet(editorConfig)()
  const features = resolveFeatures(config.features)
  const labels = resolveLabels(config.labels)
  const { has } = view.state.facet(host)

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter: (node) => {
        // Block-level styling applies regardless of the active line — a code
        // block or quote shouldn't lose its box just because you're typing in it.
        if (node.name === 'FencedCode') {
          decorateBlockLines(view, decos, node.from, node.to, 'cm-line-codeblock', 'cm-line-codeblock-first', 'cm-line-codeblock-last')
          const firstLine = view.state.doc.lineAt(node.from)
          const widget = has('CodeBlockActions')
            ? new CustomCodeActionsWidget(node.from, node.to, firstLine.text.replace(/^\s*(`{3,}|~{3,})\s*/, '').trim())
            : new CodeCopyWidget(node.from, node.to, labels.copy, labels.copied)
          decos.push(Decoration.widget({ widget, side: 1 }).range(firstLine.to))
          return
        }
        if (node.name === 'Blockquote') {
          const firstLine = view.state.doc.lineAt(node.from)
          const m = node.node.parent?.name === 'Blockquote' ? null : firstLine.text.match(ALERT_LINE_RE)
          if (!features.alerts || !m || !(ALERT_TYPES as readonly string[]).includes(m[3].toLowerCase())) {
            decorateBlockLines(view, decos, node.from, node.to, 'cm-line-blockquote', 'cm-line-blockquote-first', 'cm-line-blockquote-last')
          } else {
            const type = parseAlertType(m[3])
            decorateBlockLines(view, decos, node.from, node.to, `cm-line-alert md-alert-${type}`, 'cm-line-alert-first', 'cm-line-alert-last')
            if (!activeLines.has(firstLine.number)) {
              const markerFrom = firstLine.from + m[1].length
              const markerTo = markerFrom + m[2].length + m[4].length
              const title = m[5].trim()
              decos.push(Decoration.replace({ widget: new AlertTitleWidget(type, title ? '' : labels[`${type}Alert`]) }).range(markerFrom, markerTo))
              if (title) decos.push(Decoration.mark({ class: 'cm-alert-custom-title' }).range(markerTo, firstLine.to))
              // The parser reads `[!NOTE]` as a link; don't also conceal its brackets.
              alertMarkers.push([markerFrom, markerTo])
            }
          }
        }

        // `- [ ]` / `- [x]` task items render as a clickable checkbox, even on
        // the active line (the widget's mousedown doesn't move the caret).
        if (node.name === 'TaskMarker') {
          const checked = /x/i.test(view.state.sliceDoc(node.from, node.to))
          const widget = has('Checkbox')
            ? new CustomCheckboxWidget(checked, node.from, node.to, view.state.readOnly)
            : new CheckboxWidget(checked, node.from, node.to)
          decos.push(Decoration.replace({ widget }).range(node.from, node.to))
          const lineEnd = view.state.doc.lineAt(node.to).to
          if (checked && lineEnd > node.to) {
            decos.push(Decoration.mark({ class: 'cm-task-done' }).range(node.to, lineEnd))
          }
          return
        }

        // One wrapper around the whole span, so the chip isn't split at the backticks.
        if (node.name === 'InlineCode') {
          decos.push(Decoration.mark({ class: 'cm-inline-code' }).range(node.from, node.to))
        }

        // The source shows only while the selection is on the image itself.
        if (node.name === 'Image' && features.media) {
          const touched = !view.state.readOnly && view.state.selection.ranges.some((r) => r.from <= node.to && r.to >= node.from)
          const oneLine = view.state.doc.lineAt(node.from).to >= node.to
          const widget = !touched && oneLine ? mediaWidget(view.state, node.node) : null
          if (widget) {
            decos.push(Decoration.replace({ widget }).range(node.from, node.to))
            return false
          }
          // Left as text, with the address showing.
          return false
        }

        const lineNo = view.state.doc.lineAt(node.from).number
        if (activeLines.has(lineNo)) return

        if (node.name === 'HorizontalRule') {
          decos.push(
            Decoration.replace({ widget: new HorizontalRuleWidget() }).range(node.from, node.to),
          )
          return
        }

        // `\$` shows as `$`.
        if (node.name === 'Escape') {
          decos.push(Decoration.replace({}).range(node.from, node.from + 1))
          return
        }

        if (CONCEALED_MARK_NODES.has(node.name)) {
          let end = node.to
          // ATX heading marks ("#", "##", ...) and blockquote's ">" are each
          // followed by a single space that reads oddly once the mark itself
          // disappears — swallow it along with the mark.
          if (
            (node.name === 'HeaderMark' || node.name === 'QuoteMark') &&
            view.state.sliceDoc(node.to, node.to + 1) === ' '
          ) {
            end = node.to + 1
          }
          decos.push(Decoration.replace({}).range(node.from, end))
          return
        }

        if (
          node.name === 'CodeMark' &&
          (node.node.parent?.name === 'InlineCode' || node.node.parent?.name === 'FencedCode')
        ) {
          decos.push(Decoration.replace({}).range(node.from, node.to))
          return
        }

        if (alertMarkers.some(([f, t]) => node.from >= f && node.to <= t)) return

        if (node.name === 'LinkMark' || (node.name === 'URL' && node.node.parent?.name === 'Link')) {
          decos.push(Decoration.replace({}).range(node.from, node.to))
          return
        }

        if (node.name === 'ListMark') {
          const kind = node.node.parent?.parent?.name
          if (kind !== 'BulletList' && kind !== 'OrderedList') return
          const line = view.state.doc.lineAt(node.from)
          const tag = line.text.slice(node.to - line.from).match(/^[ \t]+<i class="bc-([a-z]+)"><\/i>/)
          const color = tag?.[1] ?? ''
          if (tag) {
            // Hide the color tag unless the cursor is on this line.
            const onLine = view.state.selection.ranges.some(r => r.from <= line.to && r.to >= line.from)
            if (!onLine) {
              const tagFrom = node.to + tag[0].indexOf('<')
              decos.push(Decoration.replace({}).range(tagFrom, node.to + tag[0].length))
            }
          }
          const isTask = /^[ \t]+\[[ xX]\]/.test(line.text.slice(node.to - line.from))
          if (isTask) {
            // The checkbox stands in for the bullet.
            decos.push(Decoration.replace({}).range(node.from, node.to))
          } else if (kind === 'BulletList') {
            decos.push(Decoration.replace({ widget: new BulletWidget(color) }).range(node.from, node.to))
          } else {
            const text = view.state.doc.sliceString(node.from, node.to)
            decos.push(Decoration.replace({ widget: new OrderedMarkWidget(text, color) }).range(node.from, node.to))
          }
        }
      },
    })

    // <mark class="hl-red">…</mark> / <span class="tc-red">…</span>: hide the tags so only the
    // coloured text shows. A tag reappears only while the selection actually overlaps it (not
    // merely touches its edge), so selecting the coloured text to recolour it keeps them hidden.
    const text = view.state.doc.sliceString(from, to)
    COLOR_TAG_RE.lastIndex = 0
    let m: RegExpExecArray | null
    while (features.highlights && (m = COLOR_TAG_RE.exec(text)) !== null) {
      const start = from + m.index
      const openEnd = start + m[1].length
      const closeStart = start + m[0].length - m[4].length
      const end = start + m[0].length
      // Leave literal examples inside code untouched.
      let inCode = false
      for (let n = syntaxTree(view.state).resolveInner(start, 1) as SyntaxNodeLike | null; n; n = n.parent) {
        if (n.name === 'FencedCode' || n.name === 'InlineCode' || n.name === 'CodeBlock') { inCode = true; break }
      }
      if (inCode) continue
      const touched = (a: number, b: number) =>
        view.state.selection.ranges.some(r => (r.empty ? r.from > a && r.from < b : r.from < b && r.to > a))
      if (!touched(start, openEnd)) decos.push(Decoration.replace({}).range(start, openEnd))
      if (!touched(closeStart, end)) decos.push(Decoration.replace({}).range(closeStart, end))
    }
  }

  return Decoration.set(decos, true)
}

export const liveMarkdownPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = buildLiveMarkdownDecorations(view)
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged || update.selectionSet ||
          update.startState.readOnly !== update.state.readOnly || syntaxTree(update.state) !== syntaxTree(update.startState)) {
        this.decorations = buildLiveMarkdownDecorations(update.view)
      }
    }
  },
  { decorations: v => v.decorations },
)
