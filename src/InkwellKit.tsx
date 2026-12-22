import {
  forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore,
  type ClipboardEvent, type CSSProperties, type DragEvent, type ReactNode, type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import { Compartment, EditorSelection, EditorState, Prec, Transaction, type Extension } from '@codemirror/state'
import { EditorView, drawSelection, keymap, placeholder as placeholderExtension, rectangularSelection } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, redo, undo } from '@codemirror/commands'
import { markdownSupport } from './markdownSupport.js'
import { printDocument, printSupport } from './print.js'
import { isFilePaste } from './paste/clipboard.js'
import { richPaste } from './paste/richPaste.js'
import { languages } from '@codemirror/language-data'
import { codeHighlighting, markdownHighlighting, shellHighlightPlugin } from './highlighting.js'
import { completion, tryAbbreviationReplace } from './completion.js'
import { autocompleteTheme } from './completionTheme.js'
import { liveMarkdownPlugin, wikiLinkPlugin } from './livePreview.js'
import { tablePlugin, tablePreviewField } from './tables.js'
import { highlightMarkPlugin } from './highlightMark.js'
import { mathPreviewField } from './math.js'
import { dataTablePreviewField } from './dataTables.js'
import { chartBuilder, chartPreviewField, type ChartRequest } from './charts.js'
import { ChartDialog } from './ChartDialog.js'
import { DEFAULT_TOOLBAR, Toolbar, type ToolbarApi, type ToolbarItem, type ToolbarPosition } from './Toolbar.js'
import { editorSnapshot, EMPTY_SNAPSHOT, runCommand, sameSnapshot, type CommandId, type EditorSnapshot } from './commands.js'
import { DEFAULT_COMPONENTS, EditorUIContext, type EditorComponents } from './components.js'
import { resolveFeatures, type Features } from './features.js'
import { resolveLabels } from './labels.js'
import { host, PortalStore } from './portals.js'
import { SlashMenuLayer, slashMenuState, type SlashState } from './SlashMenuLayer.js'
import { chartBlock, type ChartSpec } from './chartSpec.js'
import { applyInlineFormat, changeListIndent, continueOutlineItem } from './formatting.js'
import { markdownEditorTheme } from './theme.js'
import { editorConfig, type EditorConfig } from './config.js'
import { useHostTheme } from './hostTheme.js'
import { LinkDialog, linkBuilder, linkRequest, type LinkRequest } from './linkDialog.js'
import { canUpload, External, uploadFiles, uploadsField } from './uploads.js'
import { linkAt, openExternalDefault } from './links.js'
import { directionSupport, resolveDir, type TextDirection } from './direction.js'

/** `auto` follows the app around the editor. */
export type ThemeMode = 'light' | 'dark' | 'auto'

export interface ThemeOptions {
  mode?: ThemeMode
  /** Overrides for the `--ink-*` variables, e.g. `{ accent: '#7c3aed', 'font-size': '16px' }`. */
  tokens?: Record<string, string>
}

export interface InkwellKitProps extends EditorConfig {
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
  /**
   * BCP 47 language of the text, such as `zh-Hans`, `zh-Hant` or `ja`. Picks the CJK font stack and
   * line-breaking rules, and is set on the editor content for browsers and input methods.
   * Without it the editor inherits `lang` from the page, so `<html lang="ja">` works too.
   */
  lang?: string
  /**
   * The formatting toolbar, hidden while read only. `true` (default) or `false`, a list
   * of buttons, or a function that renders your own.
   */
  toolbar?: boolean | ToolbarItem[] | ((api: ToolbarApi) => ReactNode)
  /** Your own buttons, menus, dialog and so on. Replace any subset. */
  components?: Partial<EditorComponents>
  /** Where the toolbar sits. Pass with `onToolbarPositionChange` to control it. */
  toolbarPosition?: ToolbarPosition
  /** Starting position when uncontrolled. Defaults to `floating`. */
  defaultToolbarPosition?: ToolbarPosition
  /** Called when the user moves the toolbar. Save it here to keep their choice. */
  onToolbarPositionChange?: (position: ToolbarPosition) => void
  /**
   * Text direction. `auto` (default) follows the element the editor sits in, and lets each
   * line take its own direction, so Arabic and English lines mix. `ltr` and `rtl` force one
   * direction for the whole editor.
   */
  dir?: TextDirection
  placeholder?: string
  /** Extra CodeMirror extensions (collaboration, linting, …). */
  extensions?: Extension[]
  className?: string
  style?: CSSProperties
  'aria-label'?: string
}

export interface InkwellKitHandle {
  focus: () => void
  getValue: () => string
  /** Replaces the selection. Counts as a user edit. */
  insert: (text: string) => void
  /** Runs a formatting command, as the toolbar does. */
  run: (command: CommandId, color?: string | null) => void
  /** Active formats and undo availability. */
  getState: () => EditorSnapshot
  /** Calls `listener` now and whenever that state changes. Returns an unsubscribe. */
  subscribe: (listener: (state: EditorSnapshot) => void) => () => void
  /** Opens the print dialog for the document. Waits for images to load first, so use this rather than `window.print()` for long documents. */
  print: () => Promise<void>
  /** The underlying CodeMirror view, or null before mount. */
  readonly view: EditorView | null
}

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
    if (event.inputType === 'insertText' && event.data && !event.isComposing && tryAbbreviationReplace(view, event.data)) {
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
    if (key === 'k' && !event.shiftKey && !event.altKey) {
      event.preventDefault()
      event.stopPropagation()
      view.state.facet(linkBuilder)(linkRequest(view.state))
      return true
    }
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
    const config = view.state.facet(editorConfig)()
    const links = config.links
    if (link.type === 'wiki' && !resolveFeatures(config.features).wikilinks) return false
    if (link.type === 'external') (links?.openExternal ?? openExternalDefault)(link.url)
    else if (links?.open) links.open(link)
    else return false
    event.preventDefault()
    return true
  },
})

const livePreview = (features: Features): Extension => [
  wikiLinkPlugin,
  liveMarkdownPlugin,
  features.tables ? tablePreviewField : [],
  features.charts ? chartPreviewField : [],
  features.math ? mathPreviewField : [],
  features.dataTables ? dataTablePreviewField : [],
]

/** Decorations that apply in source mode too. */
const marks = (features: Features): Extension => [
  features.highlights ? highlightMarkPlugin : [],
  features.tables ? tablePlugin : [],
]

function readOnlyExtension(readOnly: boolean): Extension {
  if (!readOnly) return []
  return [
    EditorState.readOnly.of(true),
    EditorView.editable.of(false),
    // Commands and widgets can dispatch edits directly, so block them all here.
    EditorState.transactionFilter.of((tr) => (tr.docChanged && !tr.annotation(External) ? [] : tr)),
  ]
}

/** Attributes on the editable element. `lang` is left out when unset, so the page's language applies. */
const contentAttributes = (label: string, lang?: string) =>
  EditorView.contentAttributes.of(lang ? { 'aria-label': label, lang } : { 'aria-label': label })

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

export const InkwellKit = forwardRef<InkwellKitHandle, InkwellKitProps>(function InkwellKit(props, ref) {
  const {
    value, defaultValue, mode = 'live', dir: dirProp, theme = 'auto', readOnly = false, placeholder, extensions, lang,
    className, style, 'aria-label': ariaLabel = 'Markdown editor',
    toolbar = true, toolbarPosition, defaultToolbarPosition = 'floating', onToolbarPositionChange,
  } = props
  const [ownPosition, setOwnPosition] = useState(defaultToolbarPosition)
  const position = toolbarPosition ?? ownPosition
  const dir = resolveDir(dirProp)
  const showToolbar = toolbar !== false && !readOnly
  const features = resolveFeatures(props.features)
  const labels = resolveLabels(props.labels)
  const components = { ...DEFAULT_COMPONENTS, ...props.components }
  const customSlashMenu = !!props.components?.SlashMenu
  /** Changes when in-document widgets have to be rebuilt. */
  const previewKey = JSON.stringify([features, !!props.media?.resolveUrl, props.labels, Object.keys(props.components ?? {})])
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
  const [link, setLink] = useState<LinkRequest | null>(null)
  const linkRef = useRef<LinkRequest | null>(null)
  const openLink = (request: LinkRequest | null) => {
    linkRef.current = request
    setLink(request)
  }
  const portals = useMemo(() => new PortalStore(), [])
  const widgets = useSyncExternalStore(portals.subscribe, portals.getSnapshot, portals.getSnapshot)
  const listeners = useRef(new Set<(state: EditorSnapshot) => void>()).current
  const snapshotRef = useRef(EMPTY_SNAPSHOT)
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT)
  const publish = (state: EditorState) => {
    const next = editorSnapshot(state)
    if (sameSnapshot(next, snapshotRef.current)) return
    snapshotRef.current = next
    setSnapshot(next)
    listeners.forEach((listener) => listener(next))
  }
  const [slash, setSlash] = useState<SlashState | null>(null)
  const compartments = useRef({
    marks: new Compartment(),
    mode: new Compartment(),
    theme: new Compartment(),
    direction: new Compartment(),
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
          linkBuilder.of(openLink),
          uploadsField,
          host.of({ portals, has: (slot) => !!propsRef.current.components?.[slot] }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged || update.selectionSet) publish(update.state)
            if (propsRef.current.components?.SlashMenu) slashMenuState(update.view, rootRef.current, setSlash)
          }),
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
          markdownSupport(languages),
          printSupport,
          // After the link handler in markdownSupport, which has first say.
          richPaste(),
          // Order matters: markdown styles must win ties over code styles.
          codeHighlighting,
          markdownHighlighting,
          shellHighlightPlugin,
          compartments.mode.of(mode === 'live' ? livePreview(features) : []),
          compartments.marks.of(marks(features)),
          completion,
          autocompleteTheme,
          EditorView.lineWrapping,
          compartments.direction.of(directionSupport(dir)),
          compartments.theme.of(darkExtension(themeMode === 'dark')),
          compartments.placeholder.of(placeholder ? placeholderExtension(placeholder) : []),
          compartments.label.of(contentAttributes(ariaLabel, lang)),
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
            const linking = linkRef.current
            if (linking) {
              if (linking.to > linking.from && update.changes.touchesRange(linking.from, linking.to)) openLink(null)
              else {
                linking.from = update.changes.mapPos(linking.from)
                linking.to = update.changes.mapPos(linking.to)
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
    publish(view.state)
    pending.current = []
    return () => {
      view.destroy()
      portals.clear()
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

  const firstPreview = useRef(previewKey)
  useEffect(() => {
    // Dropped first so that unchanged plugins are rebuilt with the new settings.
    if (firstPreview.current !== previewKey) {
      reconfigure(compartments.mode, [])
      reconfigure(compartments.marks, [])
      firstPreview.current = previewKey
    }
    reconfigure(compartments.mode, mode === 'live' ? livePreview(features) : [])
    reconfigure(compartments.marks, marks(features))
  }, [mode, previewKey])
  useEffect(() => { reconfigure(compartments.theme, darkExtension(themeMode === 'dark')) }, [themeMode])
  useEffect(() => { reconfigure(compartments.direction, directionSupport(dir)) }, [dir])
  useEffect(() => { reconfigure(compartments.readOnly, readOnlyExtension(readOnly)) }, [readOnly])
  useEffect(() => { reconfigure(compartments.placeholder, placeholder ? placeholderExtension(placeholder) : []) }, [placeholder])
  useEffect(() => { reconfigure(compartments.label, contentAttributes(ariaLabel, lang)) }, [ariaLabel, lang])
  useEffect(() => { reconfigure(compartments.user, extensions ?? []) }, [extensions])

  useImperativeHandle(ref, () => ({
    focus: () => viewRef.current?.focus(),
    getValue: () => viewRef.current?.state.doc.toString() ?? '',
    insert: (text) => {
      const view = viewRef.current
      if (view) view.dispatch(view.state.replaceSelection(text))
    },
    run: (command, color) => { if (viewRef.current) runCommand(viewRef.current, command, color) },
    print: () => (viewRef.current ? printDocument(viewRef.current) : Promise.resolve()),
    getState: () => snapshotRef.current,
    subscribe: (listener) => {
      listeners.add(listener)
      listener(snapshotRef.current)
      return () => { listeners.delete(listener) }
    },
    get view() { return viewRef.current },
  }), [])

  // After the dialog has gone, and after any focus restore its library queues.
  const refocus = () => setTimeout(() => setTimeout(() => viewRef.current?.focus()))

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
    refocus()
  }

  const saveLink = (markdown: string) => {
    const view = viewRef.current
    const request = linkRef.current
    openLink(null)
    if (!view || !request) return
    view.dispatch({ changes: { from: request.from, to: request.to, insert: markdown }, selection: { anchor: request.from + markdown.length } })
    refocus()
  }

  /** Files pasted or dropped. Caught before CodeMirror, which would insert their bytes as text. */
  const takeFiles = (event: { preventDefault: () => void; stopPropagation: () => void }, files: File[], at?: number) => {
    const view = viewRef.current
    if (!view || !files.length || !canUpload(view)) return
    event.preventDefault()
    event.stopPropagation()
    void uploadFiles(view, files, at)
  }
  const onPaste = (event: ClipboardEvent) => {
    // Office apps add a picture of copied text; the text is what was meant.
    if (isFilePaste(event.clipboardData)) takeFiles(event, Array.from(event.clipboardData.files))
  }
  const onDrop = (event: DragEvent) => {
    const at = viewRef.current?.posAtCoords({ x: event.clientX, y: event.clientY }, false)
    takeFiles(event, Array.from(event.dataTransfer.files), at)
  }
  const onDragOver = (event: DragEvent) => {
    const view = viewRef.current
    if (view && canUpload(view) && event.dataTransfer.types.includes('Files')) event.preventDefault()
  }

  const variables = Object.fromEntries(Object.entries(tokens ?? {}).map(([k, v]) => [`--ink-${k}`, v]))

  const setPosition = (next: ToolbarPosition) => {
    setOwnPosition(next)
    onToolbarPositionChange?.(next)
  }
  const bar = showToolbar && (
    <div className="ink-toolbar-wrap">
      {typeof toolbar === 'function' ? (
        toolbar({
          run: (command, color) => { if (viewRef.current) runCommand(viewRef.current, command, color) },
          state: snapshot,
          view: viewRef.current,
          position,
          setPosition,
          vertical: position === 'left' || position === 'right',
        })
      ) : (
        <Toolbar
          items={Array.isArray(toolbar) ? toolbar : DEFAULT_TOOLBAR}
          features={features}
          uploads={!!props.media?.upload}
          view={viewRef}
          state={snapshot}
          position={position}
          onPositionChange={setPosition}
        />
      )}
    </div>
  )
  /** Theme for dialog content that a custom component renders outside the editor. */
  /** Direction a dialog outside the editor has to be given, since it cannot inherit it. */
  const scopeDir = () => (rootRef.current ? getComputedStyle(rootRef.current).direction : 'ltr') as 'ltr' | 'rtl'
  const scopeStyle = () => {
    const inline = rootRef.current?.style
    const found = Array.from(inline ?? []).filter((name) => name.startsWith('--ink-'))
    return { ...Object.fromEntries(found.map((name) => [name, inline!.getPropertyValue(name)])), ...variables } as CSSProperties
  }
  // The bar is rendered on the side it is seen, so tab order matches. The host
  // div never moves, which would drop the editor's focus and scroll position.
  const barAfter = position === 'bottom' || position === 'right'

  return (
    <EditorUIContext.Provider value={{ components, labels }}>
      <div
        ref={rootRef}
        className={className ? `inkwellkit-root ${className}` : 'inkwellkit-root'}
        lang={lang}
        data-theme={themeMode}
        data-mode={mode}
        dir={dir === 'auto' ? undefined : dir}
        data-toolbar={showToolbar ? position : undefined}
        data-slash={customSlashMenu ? 'custom' : undefined}
        style={{ ...variables, ...style } as CSSProperties}
      >
        {!barAfter && bar}
        <div ref={hostRef} className="inkwellkit-host" onPasteCapture={onPaste} onDropCapture={onDrop} onDragOverCapture={onDragOver} />
        {barAfter && bar}
        {customSlashMenu && slash && <SlashMenuLayer {...slash} view={viewRef} />}
        {chart && !readOnly && (
          <ChartDialog
            source={chart.source}
            scope={{ theme: themeMode, style: scopeStyle(), dir: scopeDir() }}
            onSave={saveChart}
            onClose={() => { openChart(null); refocus() }}
          />
        )}
        {link && !readOnly && (
          <LinkDialog
            request={link}
            scope={{ theme: themeMode, style: scopeStyle(), dir: scopeDir() }}
            onSave={saveLink}
            onClose={() => { openLink(null); refocus() }}
          />
        )}
        {widgets.map((widget) => createPortal(widget.node, widget.element, widget.key))}
      </div>
    </EditorUIContext.Provider>
  )
})

/**
 * Follows an editor's formatting state, for controls placed outside it.
 * Pass the same ref you give to `<InkwellKit>`.
 */
export function useEditorState(ref: RefObject<InkwellKitHandle | null>): EditorSnapshot {
  const [state, setState] = useState(EMPTY_SNAPSHOT)
  const bound = useRef<{ handle: InkwellKitHandle; stop: () => void } | null>(null)
  // Checked after every render, since the editor may mount later than its controls.
  useEffect(() => {
    if (bound.current?.handle === ref.current) return
    bound.current?.stop()
    bound.current = ref.current ? { handle: ref.current, stop: ref.current.subscribe(setState) } : null
  })
  useEffect(() => () => { bound.current?.stop(); bound.current = null }, [])
  return state
}
