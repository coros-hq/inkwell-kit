import { EditorView } from '@codemirror/view'

// The CodeMirror look of the editor.

export interface MarkdownThemeOptions {
  background: string
  fontFamily: string
  fontSize: number | string
  lineHeight: number | string
  fontWeight?: string
  /** CSS padding of the text column. */
  contentPadding: string
  /** CSS max-width of the text column. */
  maxWidth?: string | number
  dark: boolean
}

export function markdownEditorTheme(o: MarkdownThemeOptions) {
  const fontStyles = {
    fontFamily: o.fontFamily,
    fontSize: o.fontSize,
    lineHeight: o.lineHeight,
    fontWeight: o.fontWeight ?? '400',
    WebkitFontSmoothing: 'antialiased',
    MozOsxFontSmoothing: 'grayscale',
    fontFeatureSettings: '"kern" 1, "liga" 1, "calt" 1',
  } as const

  return EditorView.theme({
    '&': {
      backgroundColor: o.background,
      height: '100%',
    },
    // CodeMirror draws a dotted box by default; the caret already shows focus.
    '&.cm-focused': { outline: 'none' },
    '.cm-editor': {
      ...fontStyles,
    },
    '.cm-scroller': {
      overflow: 'auto',
      padding: '0',
      height: '100%',
      backgroundColor: o.background,
      ...fontStyles,
    },
    '.cm-content': {
      padding: o.contentPadding,
      maxWidth: o.maxWidth ?? 'none',
      margin: '0 auto',
      caretColor: 'var(--ink-accent)',
      ...fontStyles,
    },
    '.cm-line': {
      color: 'var(--ink-foreground)',
      fontFamily: o.fontFamily,
    },
    '.cm-gutters': { display: 'none' },
    '.cm-cursor': {
      borderLeftColor: 'var(--ink-accent)',
      borderLeftWidth: '2px',
    },
    '.cm-selectionBackground': {
      backgroundColor: 'color-mix(in srgb, var(--ink-accent) 20%, transparent) !important',
    },
    '&.cm-focused .cm-selectionBackground': {
      backgroundColor: 'color-mix(in srgb, var(--ink-accent) 25%, transparent) !important',
    },
    '.cm-activeLine': { backgroundColor: 'transparent' },
    '.cm-activeLineGutter': { backgroundColor: 'transparent' },
    // KaTeX live preview widgets
    '.cm-math-inline': {
      cursor: 'text',
      padding: '0 1px',
    },
    '.cm-math-block': {
      display: 'block',
      textAlign: 'center',
      padding: '6px 0',
      overflowX: 'auto',
      overflowY: 'hidden',
    },
    '.cm-math-block .katex-display': {
      margin: '0',
    },
    // Rendered GFM table (Normal mode live preview)
    '.cm-md-table-wrap': {
      // padding, not margin: CM measures the widget's own box
      padding: '8px 0',
      overflowX: 'auto',
    },
    '.cm-md-table': {
      width: '100%',
      borderCollapse: 'separate',
      borderSpacing: '0',
      border: '1px solid var(--ink-border)',
      borderRadius: 'var(--ink-radius)',
      overflow: 'hidden',
      fontSize: '0.92em',
      lineHeight: '1.5',
    },
    '.cm-md-table th, .cm-md-table td': {
      padding: '9px 12px',
      textAlign: 'left',
      verticalAlign: 'middle',
      borderBottom: '1px solid var(--ink-border)',
      cursor: 'text',
    },
    '.cm-md-table tbody tr:last-child td': {
      borderBottom: 'none',
    },
    '.cm-md-table th': {
      fontWeight: '500',
      color: 'var(--ink-muted-foreground)',
    },
    '.cm-md-table tbody tr:hover td': {
      backgroundColor: 'color-mix(in srgb, var(--ink-muted) 50%, transparent)',
    },
    '.cm-md-table code': {
      fontFamily: 'var(--ink-font-mono)',
      fontSize: '0.9em',
      padding: '1px 5px',
      borderRadius: 'calc(var(--ink-radius) * 0.6)',
      backgroundColor: 'var(--ink-muted)',
    },
    '.cm-md-table-link': {
      color: 'var(--ink-accent)',
      textDecoration: 'underline',
    },
    // ==Highlight== mark
    '.cm-highlight-mark': {
      backgroundColor: 'hsl(47 96% 53% / 0.3)',
      borderRadius: '2px',
      padding: '0 1px',
    },
    // Markdown table
    '.cm-table-header': {
      backgroundColor: 'color-mix(in srgb, var(--ink-accent) 10%, transparent)',
      fontWeight: '600',
    },
    '.cm-table-separator': {
      color: 'var(--ink-border)',
      opacity: '0.5',
    },
    '.cm-table-row-even': {
      backgroundColor: 'color-mix(in srgb, var(--ink-surface) 50%, transparent)',
    },
    '.cm-table-row-odd': {
      backgroundColor: 'transparent',
    },
    '.cm-table-pipe': {
      color: 'color-mix(in srgb, var(--ink-accent) 60%, transparent)',
      fontWeight: '500',
    },
  }, { dark: o.dark })
}
