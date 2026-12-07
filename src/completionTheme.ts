import { EditorView } from '@codemirror/view'
import { MENU_ICONS, iconSvg } from './menuIcons.js'

// ─── Autocomplete popup theme ──────────────────────────────────────────────────
// Shared by both the slash-command and @-mention popups (MarkdownEditor and
// QuickNoteEditor both wire this in). Icons are CodeMirror's own mechanism:
// each completion's `type` picks a `.cm-completionIcon-<type>` class, which we
// style with a `content` glyph below — see SLASH_COMMANDS' `type` field and the
// 'iknote' type used for @-mentions.

// Slash-menu icons are painted via a CSS mask so they pick up the popup's icon colour.
// Types without one (e.g. the @-mention 'iknote') fall back to a text glyph.
const ICON_GLYPH: Record<string, string> = { iknote: '📄' }

function iconRules(): Record<string, unknown> {
  const rules: Record<string, unknown> = {}
  for (const [type, glyph] of Object.entries(ICON_GLYPH)) {
    rules[`.cm-completionIcon-${type}`] = { '&:after': { content: `'${glyph}'` } }
  }
  for (const type of Object.keys(MENU_ICONS)) {
    // A mask only uses the shape, but the stroke needs a concrete color inside a data URL.
    const url = `url("data:image/svg+xml,${encodeURIComponent(iconSvg(type, 14).replace('currentColor', '#000'))}")`
    rules[`.cm-completionIcon-${type}`] = {
      '&:after': {
        content: '""',
        width: '14px',
        height: '14px',
        backgroundColor: 'currentColor',
        '-webkit-mask': `${url} center / contain no-repeat`,
        mask: `${url} center / contain no-repeat`,
      },
    }
  }
  return rules
}

export const autocompleteTheme = EditorView.theme({
  '.cm-tooltip.cm-tooltip-autocomplete': {
    backgroundColor: 'var(--ink-popover)',
    color: 'var(--ink-popover-foreground)',
    border: '1px solid var(--ink-border)',
    borderRadius: 'var(--ink-radius)',
    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    overflow: 'hidden',
    padding: '4px',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    fontFamily: 'var(--ink-font)',
    maxHeight: '320px',
    minWidth: '260px',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    padding: '6px 8px',
    borderRadius: 'calc(var(--ink-radius) * 0.6)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li:hover, .cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--ink-hover)',
    color: 'var(--ink-popover-foreground)',
  },
  '.cm-completionIcon': {
    flexShrink: '0',
    width: '16px',
    height: '16px',
    marginRight: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '11px',
    color: 'var(--ink-muted-foreground)',
    opacity: '1',
    padding: '0',
    boxSizing: 'border-box',
  },
  '.cm-completionLabel': {
    fontSize: '14px',
    fontWeight: '500',
  },
  '.cm-completionDetail': {
    flexBasis: '100%',
    marginLeft: '24px',
    fontSize: '12px',
    fontStyle: 'normal',
    color: 'var(--ink-muted-foreground)',
  },
  ...iconRules(),
})
