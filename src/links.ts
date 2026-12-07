export const NOTE_REF_RE = /\[@([^\]]+)\]\(note:\/\/([^)\s]+)\)/g

/** Obsidian-style `[[Target]]`, `[[Target|alias]]`, `[[Target#Heading]]` (not `![[embed]]`). */
export const WIKILINK_RE = /(?<!!)\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g

const EXTERNAL_RE = /\[[^\]]*\]\(\s*<?((?:https?:\/\/|mailto:)[^)\s>]+)>?[^)]*\)|(?:https?:\/\/|mailto:)[^\s<>)\]]+/gi

export interface LinkSuggestion {
  id: string
  title: string
  detail?: string
}

export type LinkTarget = { type: 'note'; id: string } | { type: 'wiki'; target: string }

export interface LinkAdapter {
  /** Suggestions for `@query` and `[[query`. */
  search?: (query: string) => LinkSuggestion[] | Promise<LinkSuggestion[]>
  /** A note reference or wikilink was clicked. */
  open?: (target: LinkTarget) => void
  /** A web or mail link was clicked. Defaults to a new tab. */
  openExternal?: (url: string) => void
}

export type FoundLink = LinkTarget | { type: 'external'; url: string }

/** The link covering `offset` in a line of markdown, if any. */
export function linkAt(text: string, offset: number): FoundLink | null {
  const find = (re: RegExp) => {
    for (const m of text.matchAll(new RegExp(re.source, re.flags))) {
      if (offset >= m.index && offset <= m.index + m[0].length) return m
    }
  }
  const external = find(EXTERNAL_RE)
  if (external) return { type: 'external', url: external[1] ?? external[0] }
  const note = find(NOTE_REF_RE)
  if (note) return { type: 'note', id: safeDecode(note[2]) }
  const wiki = find(WIKILINK_RE)
  if (wiki) return { type: 'wiki', target: wiki[1] }
  return null
}

function safeDecode(id: string): string {
  try {
    return decodeURIComponent(id)
  } catch {
    return id
  }
}

/** Parentheses are encoded too: a bare `)` would end the markdown link early. */
export function noteReference(title: string, id: string): string {
  const safeId = encodeURIComponent(id).replace(/\(/g, '%28').replace(/\)/g, '%29')
  return `[@${title.replace(/[[\]\n]/g, ' ')}](note://${safeId})`
}

export function openExternalDefault(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}
