import { HighlightStyle, syntaxHighlighting, syntaxTree } from '@codemirror/language'
import { tags } from '@lezer/highlight'
import { ViewPlugin, Decoration, EditorView } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import type { Range } from '@codemirror/state'

// ─── Syntax Highlight Style ──────────────────────────────────────────────────

export const inkwellKitHighlightStyle = HighlightStyle.define([
  {
    tag: [tags.heading1, tags.heading2, tags.heading3, tags.heading4, tags.heading5, tags.heading6],
    fontWeight: '600',
    letterSpacing: '-0.025em',
    color: 'var(--ink-foreground)',
  },
  { tag: tags.heading1, fontSize: '1.875em', fontWeight: '700' },
  { tag: tags.heading2, fontSize: '1.5em' },
  { tag: tags.heading3, fontSize: '1.25em' },
  { tag: tags.strong, fontWeight: '700', color: 'var(--ink-foreground)' },
  { tag: tags.emphasis, fontStyle: 'italic', color: 'var(--ink-foreground)' },
  { tag: tags.strikethrough, textDecoration: 'line-through', color: 'var(--ink-muted-foreground)' },
  { tag: tags.link, color: 'var(--ink-accent)', textDecoration: 'underline', textUnderlineOffset: '4px' },
  { tag: tags.url, color: 'var(--ink-accent)' },
  { tag: tags.monospace, fontFamily: 'var(--ink-font-mono)', fontSize: '0.9em' },
  { tag: tags.processingInstruction, color: 'var(--ink-muted-foreground)', opacity: '0.6' },
  { tag: tags.punctuation, color: 'var(--ink-muted-foreground)', opacity: '0.6' },
  // Styled in globals.css (.cm-quote-text) so alert lines can override it.
  { tag: tags.quote, class: 'cm-quote-text' },
  { tag: tags.list, color: 'var(--ink-foreground)' },
  { tag: tags.meta, color: 'var(--ink-muted-foreground)' },
])

export const markdownHighlighting = syntaxHighlighting(inkwellKitHighlightStyle)

// Fenced code blocks embed a real language grammar (see `codeLanguages` on the
// markdown() extension in MarkdownEditor) whose tokens — keywords, strings,
// numbers, comments — aren't covered by inkwellKitHighlightStyle above. Both
// styles run as active (non-fallback) highlighters; CodeMirror emits the union
// of their classes, so this only adds colour for tags inkwellKitHighlightStyle
// leaves unstyled (keywords, strings, numbers, function/type names, …). It
// must NOT be registered with `{ fallback: true }` — a fallback highlighter is
// ignored entirely whenever any non-fallback one (markdownHighlighting) exists.
//
// Colours resolve from the shared --code-* CSS variables (see globals.css),
// which carry per-theme light/dark values. The previous One Dark palette was
// hard-coded for a dark editor and washed out to near-invisible on the app's
// light themes.
const codeTokenHighlightStyle = HighlightStyle.define([
  {
    tag: [
      tags.keyword, tags.controlKeyword, tags.moduleKeyword,
      tags.operatorKeyword, tags.definitionKeyword, tags.self,
    ],
    color: 'var(--ink-code-kw)',
    fontWeight: '500',
  },
  {
    tag: [tags.string, tags.special(tags.string), tags.regexp, tags.character],
    color: 'var(--ink-code-str)',
  },
  {
    tag: [tags.comment, tags.lineComment, tags.blockComment, tags.docComment],
    color: 'var(--ink-code-cmt)',
    fontStyle: 'italic',
  },
  {
    tag: [
      tags.number, tags.integer, tags.float,
      tags.bool, tags.null, tags.atom,
    ],
    color: 'var(--ink-code-num)',
  },
  {
    tag: [
      tags.function(tags.variableName), tags.function(tags.propertyName),
      tags.macroName,
    ],
    color: 'var(--ink-code-fn)',
  },
  { tag: [tags.typeName, tags.className, tags.namespace], color: 'var(--ink-code-type)' },
  { tag: [tags.meta, tags.annotation], color: 'var(--ink-code-meta)' },
  // Markdown's own marks (#, **, `) are a kind of meta; keep them neutral.
  { tag: tags.processingInstruction, color: 'var(--ink-muted-foreground)' },
  { tag: [tags.propertyName, tags.attributeName], color: 'var(--ink-foreground)' },
  { tag: tags.variableName, color: 'color-mix(in srgb, var(--ink-foreground) 90%, transparent)' },
  {
    tag: [
      tags.operator, tags.punctuation, tags.bracket,
      tags.separator, tags.derefOperator,
    ],
    color: 'var(--ink-code-op)',
  },
  { tag: tags.escape, color: 'var(--ink-code-meta)' },
  { tag: tags.invalid, color: 'var(--ink-destructive)' },
])

export const codeHighlighting = syntaxHighlighting(codeTokenHighlightStyle)

// ─── Shell fences ─────────────────────────────────────────────────────────────
// CodeMirror's legacy shell mode leaves most commands uncoloured (`bunx biome init`
// is plain text), so shell fences get their own tokenizer: command, subcommand,
// flags, strings, variables, operators and comments.

const SHELL_LANGS = new Set(['sh', 'shell', 'bash', 'zsh', 'terminal', 'console', 'shellsession'])
const SHELL_TOKEN_RE = /(#.*$)|("(?:[^"\\]|\\.)*"?|'[^']*'?)|(\$\{?[\w@#?*-]+\}?)|(&&|\|\||[|;<>&]+)|(--?[\w][\w=.:/-]*)|([^\s|;<>&"'$#]+)/g

function decorateShellLine(text: string, offset: number, decos: Range<Decoration>[]) {
  let expectCmd = true
  let sawSub = false
  let m: RegExpExecArray | null
  SHELL_TOKEN_RE.lastIndex = 0
  const mark = (cls: string, start: number, len: number) =>
    decos.push(Decoration.mark({ class: cls }).range(offset + start, offset + start + len))
  // A leading `$ ` or `> ` is a prompt, not part of the command.
  const prompt = text.match(/^\s*[$>]\s/)
  if (prompt) SHELL_TOKEN_RE.lastIndex = prompt[0].length
  while ((m = SHELL_TOKEN_RE.exec(text))) {
    const [tok, comment, str, variable, op, flag, word] = m
    if (!tok) { SHELL_TOKEN_RE.lastIndex++; continue }
    if (comment) { mark('cm-sh-cmt', m.index, tok.length); break }
    if (str) { mark('cm-sh-str', m.index, tok.length); expectCmd = false; continue }
    if (variable) { mark('cm-sh-var', m.index, tok.length); expectCmd = false; continue }
    if (op) { mark('cm-sh-op', m.index, tok.length); expectCmd = true; sawSub = false; continue }
    if (flag) { mark('cm-sh-flag', m.index, tok.length); expectCmd = false; continue }
    if (word) {
      if (expectCmd) { mark('cm-sh-cmd', m.index, tok.length); expectCmd = false; sawSub = false }
      else if (!sawSub && !/[/.=]/.test(word)) { mark('cm-sh-sub', m.index, tok.length); sawSub = true }
    }
  }
}

function buildShellDecorations(view: EditorView): DecorationSet {
  const decos: Range<Decoration>[] = []
  const doc = view.state.doc
  for (const { from, to } of view.visibleRanges) {
    syntaxTree(view.state).iterate({
      from,
      to,
      enter: (node) => {
        if (node.name !== 'FencedCode') return
        const first = doc.lineAt(node.from)
        const lang = first.text.replace(/^\s*(`{3,}|~{3,})/, '').trim().split(/\s+/)[0].toLowerCase()
        if (!SHELL_LANGS.has(lang)) return false
        const last = doc.lineAt(node.to)
        for (let n = first.number + 1; n <= last.number; n++) {
          const line = doc.line(n)
          if (n === last.number && /^\s*(`{3,}|~{3,})\s*$/.test(line.text)) break
          decorateShellLine(line.text, line.from, decos)
        }
        return false
      },
    })
  }
  return Decoration.set(decos, true)
}

export const shellHighlightPlugin = [
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) { this.decorations = buildShellDecorations(view) }
      update(u: ViewUpdate) {
        if (u.docChanged || u.viewportChanged || syntaxTree(u.startState) !== syntaxTree(u.state)) {
          this.decorations = buildShellDecorations(u.view)
        }
      }
    },
    { decorations: (v) => v.decorations },
  ),
  EditorView.baseTheme({
    '.cm-sh-cmd': { color: 'var(--ink-code-fn)', fontWeight: '500' },
    '.cm-sh-sub': { color: 'var(--ink-code-num)' },
    '.cm-sh-flag': { color: 'var(--ink-code-meta)' },
    '.cm-sh-str': { color: 'var(--ink-code-str)' },
    '.cm-sh-var': { color: 'var(--ink-code-kw)' },
    '.cm-sh-op': { color: 'var(--ink-code-op)' },
    '.cm-sh-cmt': { color: 'var(--ink-code-cmt)', fontStyle: 'italic' },
  }),
]
