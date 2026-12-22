import { autocompletion, closeCompletion, startCompletion } from '@codemirror/autocomplete'
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'
import { EditorView } from '@codemirror/view'
import { ALERT_META, ALERT_TYPES } from './alerts.js'
import { chartBuilder } from './charts.js'
import { defaultTableSpec, tableBlock } from './tableSpec.js'
import { editorConfig, type EditorConfig } from './config.js'
import { noteReference } from './links.js'
import { resolveFeatures, type Features } from './features.js'
import { resolveLabels } from './labels.js'
import { linkBuilder, linkRequest } from './linkDialog.js'
import { pickFiles } from './uploads.js'

export interface SlashCommand {
  /** Typed to filter, without the slash. */
  name: string
  label: string
  detail?: string
  /** Text to insert, or a function that edits the document itself. `from`/`to` cover the typed `/name`. */
  run: string | ((view: EditorView, from: number, to: number) => void)
  /** Where the caret lands inside inserted text. Defaults to its end. */
  cursor?: number
  icon?: string
  boost?: number
}

const ALERT_SUBMENU_PREFIX = '/alert/'

/**
 * Characters that can follow `@` or an abbreviation trigger: word characters plus Han, kana and
 * Bopomofo, so `@项目` and `:今天` find their match. The regexes using it need the `u` flag.
 */
const QUERY = '[\\w\\p{scx=Han}\\p{scx=Hiragana}\\p{scx=Katakana}\\p{scx=Bopomofo}]'

// Android keyboards compose ordinary typing, so there a composition says nothing about an IME.
const ANDROID = typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)

/**
 * True while an IME has text under composition (pinyin letters, kana not yet converted). That text is
 * in the document, so `/ni` or `@ro` would look like a trigger, and Enter, which confirms the
 * candidate, could accept a menu entry instead. Triggers wait until the composition ends.
 */
const composing = (view?: EditorView) => !ANDROID && !!view?.composing

/** Closes a menu that was open before the IME started, whose entries would otherwise stay selectable. */
const closeOnComposition = EditorView.domEventHandlers({
  compositionstart: (_event, view) => {
    if (!ANDROID) closeCompletion(view)
    return false
  },
})

function pick(view: EditorView, from: number, to: number, accept?: string) {
  view.dispatch({ changes: { from, to }, selection: { anchor: from } })
  pickFiles(view, accept)
}

export const DEFAULT_SLASH_COMMANDS: SlashCommand[] = [
  { name: 'heading1', label: 'Heading 1', detail: '# Large heading', run: '# ', icon: 'ikheading1' },
  { name: 'heading2', label: 'Heading 2', detail: '## Medium heading', run: '## ', icon: 'ikheading2' },
  { name: 'heading3', label: 'Heading 3', detail: '### Small heading', run: '### ', icon: 'ikheading3' },
  { name: 'bullet', label: 'Bullet List', detail: '- Unordered list', run: '- ', icon: 'ikbullet' },
  { name: 'numbered', label: 'Numbered List', detail: '1. Ordered list', run: '1. ', icon: 'iknumbered' },
  { name: 'todo', label: 'To-do', detail: '- [ ] Checkbox item', run: '- [ ] ', icon: 'iktodo' },
  { name: 'quote', label: 'Quote', detail: '> Blockquote', run: '> ', icon: 'ikquote' },
  {
    name: 'alert',
    label: 'Alert  ›',
    detail: 'Note, Tip, Important, Warning or Caution callout',
    icon: 'ikalertnote',
    run: (view, from, to) => {
      view.dispatch({
        changes: { from, to, insert: ALERT_SUBMENU_PREFIX },
        selection: { anchor: from + ALERT_SUBMENU_PREFIX.length },
      })
      startCompletion(view)
    },
  },
  { name: 'code', label: 'Code Block', detail: 'Fenced code block', run: '```\n\n```', cursor: 4, icon: 'ikcode' },
  { name: 'mdtable', label: 'Table', detail: '3-column table', run: '| Column 1 | Column 2 | Column 3 |\n| -------- | -------- | -------- |\n| Cell     | Cell     | Cell     |\n', icon: 'ikmdtable' },
  { name: 'datatable', label: 'Data table', detail: 'Typed columns, select tags and sums', run: tableBlock(defaultTableSpec()) + '\n', icon: 'ikdatatable' },
  {
    name: 'chart',
    label: 'Chart',
    detail: 'Bar, line, area, pie or donut',
    icon: 'ikchart',
    run: (view, from, to) => {
      view.dispatch({ changes: { from, to }, selection: { anchor: from } })
      view.state.facet(chartBuilder)({ from, to: from })
    },
  },
  {
    name: 'link',
    label: 'Link',
    detail: 'Link to a web page',
    icon: 'iklink',
    run: (view, from, to) => {
      view.dispatch({ changes: { from, to }, selection: { anchor: from } })
      view.state.facet(linkBuilder)(linkRequest(view.state))
    },
  },
  { name: 'image', label: 'Image', detail: 'Upload a picture', icon: 'ikimage', run: (view, from, to) => pick(view, from, to, 'image/*') },
  { name: 'file', label: 'File', detail: 'Upload a video, audio or document', icon: 'ikfile', run: (view, from, to) => pick(view, from, to) },
  { name: 'highlight', label: 'Highlight', detail: '==highlighted text==', run: '====', cursor: 2, icon: 'ikhighlight', boost: -1 },
  { name: 'divider', label: 'Divider', detail: '--- Horizontal rule', run: '---\n', icon: 'ikdivider' },
  { name: 'bold', label: 'Bold', detail: '**bold text**', run: '****', cursor: 2, icon: 'ikbold', boost: -1 },
  { name: 'italic', label: 'Italic', detail: '*italic text*', run: '**', cursor: 1, icon: 'ikitalic', boost: -1 },
]

function alertSubmenu(from: number, config: EditorConfig): CompletionResult {
  const labels = resolveLabels(config.labels)
  return {
    from,
    validFor: /^\/alert\/\w*$/,
    options: ALERT_TYPES.map((type, i) => ({
      label: `${ALERT_SUBMENU_PREFIX}${type}`,
      displayLabel: labels[`${type}Alert`],
      detail: labels.slash[`alert/${type}`]?.detail ?? ALERT_META[type].hint,
      type: `ikalert${type}`,
      boost: -i, // keep the Note → Caution order
      apply: (view: EditorView, _c: Completion, a: number, b: number) => {
        const line = view.state.doc.lineAt(a)
        const needsLeading = a !== line.from || line.text.slice(b - line.from).trim().length > 0
        const insert = `${needsLeading ? '\n' : ''}> [!${type.toUpperCase()}]\n> `
        view.dispatch({ changes: { from: a, to: b, insert }, selection: { anchor: a + insert.length } })
      },
    })),
  }
}

function textBeforeCursor(context: CompletionContext) {
  const line = context.state.doc.lineAt(context.pos)
  return { line, before: context.state.sliceDoc(line.from, context.pos) }
}

/** Built-in commands that disappear with a feature. */
const NEEDS: Record<string, keyof Features> = { alert: 'alerts', mdtable: 'tables', datatable: 'dataTables', chart: 'charts', highlight: 'highlights', image: 'media', file: 'media' }

function slashCompletion(context: CompletionContext): CompletionResult | null {
  if (composing(context.view)) return null
  const { line, before } = textBeforeCursor(context)
  const config = context.state.facet(editorConfig)()
  const features = resolveFeatures(config.features)

  const sub = features.alerts ? before.match(/^(\s*)\/alert\/\w*$/) : null
  if (sub) return alertSubmenu(line.from + sub[1].length, config)

  const match = before.match(/^(\s*)\/\w*$/)
  if (!match) return null

  const defaults = DEFAULT_SLASH_COMMANDS.filter((cmd) => !NEEDS[cmd.name] || features[NEEDS[cmd.name]])
    .filter((cmd) => config.media?.upload || (cmd.name !== 'image' && cmd.name !== 'file'))
    .map((cmd) => ({ ...cmd, ...config.labels?.slash?.[cmd.name] }))
  const custom = config.slashCommands
  const commands = typeof custom === 'function' ? custom(defaults) : (custom ?? defaults)

  return {
    from: line.from + match[1].length,
    validFor: /^\/\w*$/,
    options: commands.map((cmd) => ({
      label: `/${cmd.name}`,
      displayLabel: cmd.label,
      detail: cmd.detail,
      boost: cmd.boost,
      type: cmd.icon,
      apply: (view: EditorView, _c: Completion, from: number, to: number) => {
        if (typeof cmd.run !== 'string') return cmd.run(view, from, to)
        view.dispatch({
          changes: { from, to, insert: cmd.run },
          selection: { anchor: from + (cmd.cursor ?? cmd.run.length) },
        })
      },
    })),
  }
}

/** `@query` inserts a note reference; `[[query` inserts a wikilink. */
async function linkCompletion(context: CompletionContext): Promise<CompletionResult | null> {
  if (composing(context.view)) return null
  const config = context.state.facet(editorConfig)()
  const search = config.links?.search
  if (!search) return null

  const { line, before } = textBeforeCursor(context)
  const wiki = resolveFeatures(config.features).wikilinks ? before.match(/(?<!!)\[\[([^\]\n|]*)$/) : null
  const mention = wiki ? null : before.match(new RegExp(`(?:^|\\s)@(${QUERY}*)$`, 'u'))
  const match = wiki ?? mention
  if (!match) return null

  const query = match[1]
  const found = (await search(query)).slice(0, 20)
  if (context.aborted || found.length === 0) return null

  return {
    from: line.from + before.length - query.length,
    // The host did the matching, so don't filter its results a second time.
    filter: false,
    options: found.map((item) => ({
      label: item.title,
      detail: item.detail,
      type: 'iknote',
      apply: (view: EditorView, _c: Completion, from: number, to: number) => {
        const start = from - (wiki ? 2 : 1)
        // closeBrackets-style hosts may already have typed the closing `]]`.
        const end = wiki && view.state.sliceDoc(to, to + 2) === ']]' ? to + 2 : to
        const insert = wiki ? `[[${item.title}]]` : noteReference(item.title, item.id)
        view.dispatch({ changes: { from: start, to: end, insert }, selection: { anchor: start + insert.length } })
      },
    })),
  }
}

const BUILT_IN_ABBREVIATIONS: Record<string, () => string> = {
  today: () => isoDate(0),
  tomorrow: () => isoDate(1),
  nextweek: () => isoDate(7),
  nextmonth: () => { const d = new Date(); d.setMonth(d.getMonth() + 1); return localDate(d) },
  now: () => new Date().toTimeString().substring(0, 5),
}

// Local calendar date: toISOString() is UTC and gives yesterday or tomorrow near midnight.
function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function isoDate(offsetDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return localDate(d)
}

function abbreviationParts(config: EditorConfig) {
  const trigger: string = config.abbreviationTrigger || ':'
  const esc = trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const values = new Map<string, string>()
  for (const [key, make] of Object.entries(BUILT_IN_ABBREVIATIONS)) values.set(key, make())
  for (const [key, value] of Object.entries(config.abbreviations ?? {})) values.set(key, value)
  return { trigger, esc, values }
}

function abbreviationCompletion(context: CompletionContext): CompletionResult | null {
  if (composing(context.view)) return null
  const { trigger, esc, values } = abbreviationParts(context.state.facet(editorConfig)())
  const { line, before } = textBeforeCursor(context)
  const match = before.match(new RegExp(`(^|\\s)(${esc}${QUERY}*)$`, 'u'))
  if (!match) return null

  const options = [...values]
    .map(([key, value]) => ({ label: `${trigger}${key}`, detail: value, apply: value }))
    .filter((o) => o.label.startsWith(match[2]))
  if (options.length === 0) return null

  return { from: line.from + match.index! + match[1].length, validFor: new RegExp(`^${esc}${QUERY}*$`, 'u'), options }
}

/** Expands `:today` and friends as soon as the last letter of the key is typed. */
export function tryAbbreviationReplace(view: EditorView, pending: string): boolean {
  if (view.state.readOnly) return false
  const { esc, values } = abbreviationParts(view.state.facet(editorConfig)())
  const pos = view.state.selection.main.head
  const line = view.state.doc.lineAt(pos)
  const before = view.state.sliceDoc(line.from, pos) + pending
  const match = before.match(new RegExp(`(^|\\s)${esc}(${QUERY}+)$`, 'u'))
  const value = match ? values.get(match[2]) : undefined
  if (!match || !value) return false

  const from = line.from + match.index! + match[1].length
  view.dispatch({
    changes: { from, to: pos, insert: value },
    selection: { anchor: from + value.length },
    userEvent: 'input.type',
  })
  return true
}

export const completion = [
  autocompletion({
    override: [slashCompletion, linkCompletion, abbreviationCompletion],
    activateOnTyping: true,
    closeOnBlur: true,
  }),
  closeOnComposition,
]
