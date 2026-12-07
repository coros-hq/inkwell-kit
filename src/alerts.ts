// GitHub-style alerts: a blockquote whose first line is `[!TYPE]`, e.g.
//
//   > [!WARNING] Optional custom title
//   > Body text, any markdown.
//
// Shared by the Reading view (remarkAlerts → RichPreview), Normal-mode live
// preview (editorExtensions.ts) and the slash menu, so all three agree on the
// types, labels and icons. Styling lives in styles.css.

export const ALERT_TYPES = ['note', 'tip', 'important', 'warning', 'caution'] as const
export type AlertType = (typeof ALERT_TYPES)[number]

export const ALERT_META: Record<AlertType, { label: string; hint: string }> = {
  note: { label: 'Note', hint: 'Useful information worth noticing' },
  tip: { label: 'Tip', hint: 'Advice for doing things better' },
  important: { label: 'Important', hint: 'Key information not to miss' },
  warning: { label: 'Warning', hint: 'Needs attention to avoid problems' },
  caution: { label: 'Caution', hint: 'Risks or negative outcomes' },
}

/** The `[!TYPE] optional title` marker at the start of an alert's first line (after `> `). */
export const ALERT_MARKER_RE = /^\[!(note|tip|important|warning|caution)\][ \t]*([^\n]*)/i

export function parseAlertType(raw: string): AlertType {
  return raw.toLowerCase() as AlertType
}

