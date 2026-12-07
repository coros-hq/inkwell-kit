import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type CSSProperties } from 'react'
import { Annotation, Compartment, EditorSelection, EditorState, Prec, Transaction, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, keymap, placeholder as placeholderExtension, rectangularSelection } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, redo, undo } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { languages } from '@codemirror/language-data'
import { codeHighlighting, markdownHighlighting, shellHighlightPlugin } from './highlighting.js'
import { completion, tryAbbreviationReplace } from './completion.js'
import { autocompleteTheme } from './completionTheme.js'
import { liveMarkdownPlugin, wikiLinkPlugin } from './livePreview.js'
import { tablePlugin, tablePreviewField } from './tables.js'
import { highlightMarkPlugin } from './highlightMark.js'
import { chartBuilder, chartPreviewField, type ChartRequest } from './charts.js'
import { ChartDialog } from './ChartDialog.js'
import { Toolbar, type ToolbarPosition } from './Toolbar.js'
import { chartBlock, type ChartSpec } from './chartSpec.js'
import { applyInlineFormat, changeListIndent, continueOutlineItem } from './formatting.js'
import { markdownEditorTheme } from './theme.js'
import { editorConfig, type EditorConfig } from './config.js'
import { useHostTheme } from './hostTheme.js'
import { linkAt, openExternalDefault } from './links.js'

/** `auto` follows the app around the editor. */
export type ThemeMode = 'light' | 'dark' | 'auto'

export interface ThemeOptions {
  mode?: ThemeMode
  /** Overrides for the `--ink-*` variables, e.g. `{ accent: '#7c3aed', 'font-size': '16px' }`. */
  tokens?: Record<string, string>
}

export interface InkwellEditorProps extends EditorConfig {
  /** Markdown text. Pass with `onChange` for a controlled editor. */
  value?: string
  /** Starting text for an uncontrolled editor. */
  defaultValue?: string
  /** Called for user edits only, never for changes that arrive through `value`. */
  onChange?: (value: string) => void
  /** `live` hides markdown marks away from the caret; `source` shows raw markdown. */
  mode?: 'live' | 'source'
  theme?: ThemeMode | ThemeOptions
  readOnly?: boolean
  /** The formatting toolbar. On by default, and hidden while read only. */
  toolbar?: boolean
  /** Where the toolbar sits. Pass with `onToolbarPositionChange` to control it. */
  toolbarPosition?: ToolbarPosition
  /** Starting position when uncontrolled. Defaults to `floating`. */
  defaultToolbarPosition?: ToolbarPosition
  /** Called when the user moves the toolbar. Save it here to keep their choice. */
  onToolbarPositionChange?: (position: ToolbarPosition) => void
  placeholder?: string
  /** Extra CodeMirror extensions (collaboration, linting, …). */
  extensions?: Extension[]
  className?: string
  style?: CSSProperties
  'aria-label'?: string
}

export interface InkwellEditorHandle {
  focus: () => void
  getValue: () => string
  /** Replaces the selection. Counts as a user edit. */
  insert: (text: string) => void
  /** The underlying CodeMirror view, or null before mount. */
  readonly view: EditorView | null
}

/** Marks transactions that mirror the `value` prop. */
const External = Annotation.define<boolean>()

const normalize = (text: string) => text.replace(/\r\n?/g, '\n')

function selectNextOccurrence(view: EditorView): boolean {
  const { state } = view
  const main = state.selection.main
  if (main.empty) {
    const ranges = state.selection.ranges.map((r) => state.wordAt(r.head) ?? r)
    view.dispatch({ selection: EditorSelection.create(ranges, state.selection.mainIndex), scrollIntoView: true })
    return true
  }
  const text = state.sliceDoc(main.from, main.to)
  const doc = state.doc.toString()
  const taken = (from: number) => state.selection.ranges.some((r) => r.from === from)
  // Search after the main selection first, then wrap to the top.
  let at = doc.indexOf(text, main.to)
  while (at >= 0 && taken(at)) at = doc.indexOf(text, at + text.length)
  if (at < 0) {
    at = doc.indexOf(text)
    while (at >= 0 && taken(at)) at = doc.indexOf(text, at + text.length)
  }
  if (at < 0) return true
  view.dispatch({
    selection: state.selection.addRange(EditorSelection.range(at, at + text.length), true),
    scrollIntoView: true,
  })
  return true
}

const interactions = EditorView.domEventHandlers({
  beforeinput: (event, view) => {
    // Chromium fires native undo/redo that bypasses CodeMirror's history.
    if (event.inputType === 'historyUndo') { event.preventDefault(); undo(view); return true }
    if (event.inputType === 'historyRedo') { event.preventDefault(); redo(view); return true }
    if (event.inputType === 'insertText' && event.data && tryAbbreviationReplace(view, event.data)) {
      event.preventDefault()
      return true
    }
    return false
  },
  keydown: (event, view) => {
    if (!(event.metaKey || event.ctrlKey) || view.state.readOnly) return false
    const key = event.key.toLowerCase()
    const wrap = (prefix: string, suffix: string) => {
      event.preventDefault()
      // Hosts often bind these keys on window (e.g. Cmd+B for a sidebar).
      event.stopPropagation()
      applyInlineFormat(view, prefix, suffix)
      return true
    }
    if (key === 'b') return wrap('**', '**')
    if (key === 'i') return wrap('_', '_')
    if (key === 'u') return wrap('<u>', '</u>')
    if (event.shiftKey && key === 's') return wrap('~~', '~~')
    return false
  },
  mousedown: (event, view) => {
    if (event.button !== 0 || event.shiftKey || event.altKey) return false
    const modifier = event.metaKey || event.ctrlKey
    // A plain click opens links only where they look like links.
    const concealed = view.dom.closest('[data-mode]')?.getAttribute('data-mode') === 'live'
    if (!concealed && !modifier) return false
    const pos = view.posAtCoords({ x: event.clientX, y: event.clientY })
    if (pos == null) return false
    const line = view.state.doc.lineAt(pos)
    const editingLine = !view.state.readOnly &&
      view.state.selection.ranges.some((r) => view.state.doc.lineAt(r.head).number === line.number)
    if (!modifier && editingLine) return false

    const link = linkAt(line.text, pos - line.from)
    if (!link) return false
    const links = view.state.facet(editorConfig)().links
    if (link.type === 'external') (links?.openExternal ?? openExternalDefault)(link.url)
    else if (links?.open) links.open(link)
    else return false
    event.preventDefault()
    return true
  },
})

const livePreview: Extension = [wikiLinkPlugin, liveMarkdownPlugin, tablePreviewField, chartPreviewField]

function readOnlyExtension(readOnly: boolean): Extension {
  if (!readOnly) return []
  return [
    EditorState.readOnly.of(true),
    EditorView.editable.of(false),
    // Commands and widgets can dispatch edits directly, so block them all here.
    EditorState.transactionFilter.of((tr) => (tr.docChanged && !tr.annotation(External) ? [] : tr)),
  ]
}

const darkExtension = (dark: boolean) =>
  markdownEditorTheme({
    background: 'var(--ink-background)',
    fontFamily: 'var(--ink-font)',
    fontSize: 'var(--ink-font-size)',
    lineHeight: 'var(--ink-line-height)',
    contentPadding: 'var(--ink-padding)',
    maxWidth: 'var(--ink-max-width)',
    dark,
  })

export const InkwellEditor = forwardRef<InkwellEditorHandle, InkwellEditorProps>(function InkwellEditor(props, ref) {
  const {
    value, defaultValue, mode = 'live', theme = 'auto', readOnly = false, placeholder, extensions,
    className, style, 'aria-label': ariaLabel = 'Markdown editor',
    toolbar = true, toolbarPosition, defaultToolbarPosition = 'floating', onToolbarPositionChange,
  } = props
  const [ownPosition, setOwnPosition] = useState(defaultToolbarPosition)
  const position = toolbarPosition ?? ownPosition
  const showToolbar = toolbar && !readOnly
  const floatingRef = useRef(false)
  floatingRef.current = showToolbar && position === 'floating'
  const requested = typeof theme === 'string' ? theme : (theme.mode ?? 'auto')
  const tokens = typeof theme === 'string' ? undefined : theme.tokens

  const rootRef = useRef<HTMLDivElement>(null)
  const themeMode = useHostTheme(rootRef, requested === 'auto' ? undefined : requested)
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const propsRef = useRef(props)
  propsRef.current = props
  /** Texts sent to `onChange` that have not come back through `value` yet. */
  const pending = useRef<string[]>([])
  const [chart, setChart] = useState<ChartRequest | null>(null)
  /** The same request, with positions kept current while the dialog is open. */
  const chartRef = useRef<ChartRequest | null>(null)
  const openChart = (request: ChartRequest | null) => {
    chartRef.current = request
    setChart(request)
  }
  const compartments = useRef({
    mode: new Compartment(),
    theme: new Compartment(),
    readOnly: new Compartment(),
    placeholder: new Compartment(),
    label: new Compartment(),
    user: new Compartment(),
  }).current

  // The view is created once; later prop changes go through compartments, which
  // keeps the caret and undo history.
  useEffect(() => {
    const view = new EditorView({
      parent: hostRef.current!,
      state: EditorState.create({
        doc: propsRef.current.value ?? propsRef.current.defaultValue ?? '',
        extensions: [
          // First, so host extensions (vim, collaboration) see input before ours.
          compartments.user.of(extensions ?? []),
          compartments.readOnly.of(readOnlyExtension(readOnly)),
          editorConfig.of(() => propsRef.current),
          chartBuilder.of(openChart),
          // Keeps the caret from scrolling underneath the floating toolbar.
          EditorView.scrollMargins.of(() => (floatingRef.current ? { bottom: 72 } : null)),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          drawSelection(),
          EditorState.allowMultipleSelections.of(true),
          EditorView.clickAddsSelectionRange.of((e) => e.metaKey || e.ctrlKey || e.altKey),
          rectangularSelection({ eventFilter: (e) => e.altKey && e.shiftKey }),
          keymap.of([{ key: 'Mod-d', run: selectNextOccurrence, preventDefault: true }]),
          Prec.high(keymap.of([
            { key: 'Tab', run: (v) => !v.state.readOnly && changeListIndent(v, 1) },
            { key: 'Shift-Tab', run: (v) => !v.state.readOnly && changeListIndent(v, -1) },
            { key: 'Enter', run: (v) => !v.state.readOnly && continueOutlineItem(v) },
          ])),
          interactions,
          markdown({ base: markdownLanguage, codeLanguages: languages }),
          // Order matters: markdown styles must win ties over code styles.
          codeHighlighting,
          markdownHighlighting,
          shellHighlightPlugin,
          compartments.mode.of(mode === 'live' ? livePreview : []),
          highlightMarkPlugin,
          tablePlugin,
          completion,
          autocompleteTheme,
          EditorView.lineWrapping,
          compartments.theme.of(darkExtension(themeMode === 'dark')),
          compartments.placeholder.of(placeholder ? placeholderExtension(placeholder) : []),
          compartments.label.of(EditorView.contentAttributes.of({ 'aria-label': ariaLabel })),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            const request = chartRef.current
            if (request) {
              // An outside change to the block being edited would be overwritten on save.
              if (request.source !== undefined && update.changes.touchesRange(request.from, request.to)) openChart(null)
              else {
                request.from = update.changes.mapPos(request.from)
                request.to = update.changes.mapPos(request.to)
              }
            }
            if (update.transactions.every((tr) => !tr.docChanged || tr.annotation(External))) return
            const next = update.state.doc.toString()
            const { value: controlled, onChange } = propsRef.current
            if (!onChange) return
            if (controlled !== undefined) pending.current.push(next)
            onChange(next)
          }),
        ],
      }),
    })
    viewRef.current = view
    pending.current = []
    return () => {
      view.destroy()
      viewRef.current = null
    }
  }, [])

  useEffect(() => {
    const view = viewRef.current
    if (!view || value === undefined) return
    // A late echo of something the user already typed past must not revert it.
    const echo = pending.current.indexOf(value)
    if (echo >= 0) {
      pending.current.splice(0, echo + 1)
      return
    }
    pending.current = []
    const current = view.state.doc.toString()
    const next = normalize(value)
    if (current === next) return
    // Replace only the differing middle so the caret stays where it was.
    let start = 0
    const max = Math.min(current.length, next.length)
    while (start < max && current[start] === next[start]) start++
    let end = 0
    while (end < max - start && current[current.length - 1 - end] === next[next.length - 1 - end]) end++
    view.dispatch({
      changes: { from: start, to: current.length - end, insert: next.slice(start, next.length - end) },
      annotations: [External.of(true), Transaction.addToHistory.of(false)],
    })
  }, [value])

  const reconfigure = (compartment: Compartment, extension: Extension) =>
    viewRef.current?.dispatch({ effects: compartment.reconfigure(extension) })

  useEffect(() => { reconfigure(compartments.mode, mode === 'live' ? livePreview : []) }, [mode])
  useEffect(() => { reconfigure(compartments.theme, darkExtension(themeMode === 'dark')) }, [themeMode])
  useEffect(() => { reconfigure(compartments.readOnly, readOnlyExtension(readOnly)) }, [readOnly])
  useEffect(() => { reconfigure(compartments.placeholder, placeholder ? placeholderExtension(placeholder) : []) }, [placeholder])
  useEffect(() => { reconfigure(compartments.label, EditorView.contentAttributes.of({ 'aria-label': ariaLabel })) }, [ariaLabel])
  useEffect(() => { reconfigure(compartments.user, extensions ?? []) }, [extensions])

  useImperativeHandle(ref, () => ({
    focus: () => viewRef.current?.focus(),
    getValue: () => viewRef.current?.state.doc.toString() ?? '',
    insert: (text) => {
      const view = viewRef.current
      if (view) view.dispatch(view.state.replaceSelection(text))
    },
    get view() { return viewRef.current },
  }), [])

  const saveChart = (spec: ChartSpec) => {
    const view = viewRef.current
    const request = chartRef.current
    openChart(null)
    if (!view || !request) return
    const { from, to, source } = request
    const line = view.state.doc.lineAt(from)
    if (source !== undefined) {
      view.dispatch({ changes: { from, to, insert: chartBlock(spec, line.text.match(/^\s*/)![0]) } })
    } else {
      // A fence has to start and end on its own line.
      const before = view.state.sliceDoc(line.from, from).trim() ? '\n' : ''
      const insert = `${before}${chartBlock(spec)}\n`
      const start = before ? from : line.from
      view.dispatch({ changes: { from: start, to: from, insert }, selection: { anchor: start + insert.length } })
    }
    view.focus()
  }

  const variables = Object.fromEntries(Object.entries(tokens ?? {}).map(([k, v]) => [`--ink-${k}`, v]))

  const bar = showToolbar && (
    <Toolbar
      view={viewRef}
      position={position}
      onPositionChange={(next) => {
        setOwnPosition(next)
        onToolbarPositionChange?.(next)
      }}
    />
  )
  // The bar is rendered on the side it is seen, so tab order matches. The host
  // div never moves, which would drop the editor's focus and scroll position.
  const barAfter = position === 'bottom' || position === 'right'

  return (
    <div
      ref={rootRef}
      className={className ? `inkwell-root ${className}` : 'inkwell-root'}
      data-theme={themeMode}
      data-mode={mode}
      data-toolbar={showToolbar ? position : undefined}
      style={{ ...variables, ...style } as CSSProperties}
    >
      {!barAfter && bar}
      <div ref={hostRef} className="inkwell-host" />
      {barAfter && bar}
      {chart && !readOnly && (
        <ChartDialog source={chart.source} onSave={saveChart} onClose={() => { openChart(null); viewRef.current?.focus() }} />
      )}
    </div>
  )
})
