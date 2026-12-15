// Turns the HTML a browser puts on the clipboard (Word, Google Docs, Notion, web pages) into markdown.
//
// A small DOM walker, no dependencies. The HTML is parsed with DOMParser, which gives an inert
// document: scripts never run and nothing loads. It needs only a DOM, so it runs under jsdom.
//
//   blocksOf()  walks block structure: headings, lists, tables, quotes, code
//   inlineNode() walks text, collecting tokens that remember bold/italic/strike
//   serialize() merges neighbouring tokens that share formatting, so `<b>a</b><b>b</b>` is one run

/** Larger clipboards fall back to plain text instead of stalling the page. */
export const MAX_HTML_LENGTH = 2_000_000

export interface HtmlToMarkdownOptions {
  /** `$` starts a formula when math is on, so literal dollars are escaped. Default true. */
  math?: boolean
}

interface Fmt { b: boolean; i: boolean; s: boolean }
interface Ctx {
  math: boolean
  fmt: Fmt
  /** Inside a heading or table cell: line breaks become spaces. */
  flat: boolean
  /** Inside a table cell: pipes are escaped. */
  cell: boolean
  /** Inside a heading: bold would be redundant. */
  noBold: boolean
}
interface Tok { t: string; f: Fmt }
/** `box` is a checkbox that starts the block: true when ticked. The text leaves the marker out. */
interface Block { text: string; list?: boolean; box?: boolean }

const PLAIN: Fmt = { b: false, i: false, s: false }
/** Stands for a hard line break until the paragraph is finished. */
const BREAK = '\u0001'

const BLOCK = new Set([
  'address', 'article', 'aside', 'blockquote', 'body', 'caption', 'center', 'dd', 'details', 'dialog', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'html',
  'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
])
const BLOCK_SELECTOR = Array.from(BLOCK).join(',')
/** Elements with nothing to say in markdown. */
const SKIP = new Set([
  'script', 'style', 'head', 'title', 'meta', 'link', 'template', 'noscript', 'svg', 'canvas', 'iframe', 'object', 'embed',
  'video', 'audio', 'button', 'select', 'textarea', 'xml', 'base', 'map', 'datalist',
])
const CODE_INLINE = new Set(['code', 'kbd', 'samp', 'tt'])

const tagOf = (el: Element) => el.localName.toLowerCase()
const isElement = (n: Node): n is Element => n.nodeType === 1
const style = (el: Element, prop: string) => {
  const css = el.getAttribute('style')
  if (!css) return undefined
  // `(^|;)` keeps `mso-bidi-font-weight` from passing for `font-weight`.
  return new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i').exec(css)?.[1].trim().toLowerCase()
}

// ---------------------------------------------------------------- escaping

/** Keeps characters that would change the meaning of plain text from doing so. */
function escapeText(text: string, ctx: Ctx): string {
  let out = text.replace(/\\(?=[!-/:-@[-`{-~]|$)/g, '\\\\')
  out = out.replace(/[`[\]]/g, '\\$&')
  if (ctx.math) out = out.replace(/\$/g, '\\$')
  out = out.replace(/<(?=[A-Za-z/!?])/g, '\\<').replace(/&(?=#?\w+;)/g, '\\&')
  out = out.replace(/~~/g, '\\~\\~').replace(/==/g, '=\\=')
  // Emphasis needs a neighbour that is not a space, and `_` cannot start inside a word.
  out = out.replace(/\*/g, (m, at: number) => (/\s/.test(out[at - 1] ?? 'x') && /\s/.test(out[at + 1] ?? 'x') ? m : '\\*'))
  out = out.replace(/_/g, (m, at: number) => {
    const before = out[at - 1] ?? ' ', after = out[at + 1] ?? ' '
    if (/\s/.test(before) && /\s/.test(after)) return m
    return /\w/.test(before) && /\w/.test(after) ? m : '\\_'
  })
  if (ctx.cell) out = out.replace(/\|/g, '\\|')
  return out
}

/** Marks a finished paragraph's line starts would turn into block syntax. */
function escapeLineStart(line: string): string {
  return line
    .replace(/^(#{1,6})(?=\s|$)/, '\\$1')
    .replace(/^([-+])(?=\s|$)/, '\\$1')
    .replace(/^(-+|=+)\s*$/, (m) => `\\${m}`)
    .replace(/^>/, '\\>')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')
}

// ---------------------------------------------------------------- addresses

/** The address if its scheme is one of `schemes`; otherwise undefined. */
function safeUrl(raw: string | null, schemes: string[]): string | undefined {
  if (!raw) return undefined
  // Browsers ignore whitespace and control characters inside a scheme ("java\nscript:").
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(raw.replace(/[\u0000-\u0020\u007f-\u009f\u200b\u00a0]+/g, ''))?.[1].toLowerCase()
  if (!scheme || !schemes.includes(scheme + ':')) return undefined
  return raw.trim().replace(/[\s\u0000-\u001f\u007f()<>\\]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)
}

// ---------------------------------------------------------------- inline

/** The formatting an element adds to what is inside it. A style beats a tag: Google Docs wraps everything in `<b style="font-weight:normal">`. */
function withFormat(el: Element, ctx: Ctx): Ctx {
  const tag = tagOf(el)
  let { b, i, s } = ctx.fmt
  if (tag === 'b' || tag === 'strong') b = true
  if (tag === 'i' || tag === 'em' || tag === 'cite' || tag === 'dfn' || tag === 'var') i = true
  if (tag === 's' || tag === 'del' || tag === 'strike') s = true
  const weight = style(el, 'font-weight')
  if (weight) {
    const n = Number(weight)
    if (weight === 'bold' || weight === 'bolder' || n >= 600) b = true
    else if (weight === 'normal' || weight === 'lighter' || n < 600) b = false
  }
  const slant = style(el, 'font-style')
  if (slant === 'italic' || slant === 'oblique') i = true
  else if (slant === 'normal') i = false
  if (/line-through/.test(style(el, 'text-decoration') ?? style(el, 'text-decoration-line') ?? '')) s = true
  if (ctx.noBold) b = false
  if (b === ctx.fmt.b && i === ctx.fmt.i && s === ctx.fmt.s) return ctx
  return { ...ctx, fmt: { b, i, s } }
}

const collapse = (text: string) => text.replace(/[\s\u00a0]+/g, ' ')

function inlineCode(el: Element, ctx: Ctx): string {
  const text = collapse(el.textContent ?? '').trim()
  if (!text) return ''
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(longest + 1)
  const body = /^`|`$/.test(text) ? ` ${text} ` : text
  return fence + (ctx.cell ? body.replace(/\|/g, '\\|') : body) + fence
}

/** A drawn checkbox: a real input, an ARIA one, or an empty element with "checkbox" in its class (Notion). */
const isCheckbox = (el: Element) =>
  (tagOf(el) === 'input' && el.getAttribute('type')?.toLowerCase() === 'checkbox') ||
  el.getAttribute('role') === 'checkbox' ||
  (/\bcheckbox\b/i.test(el.getAttribute('class') ?? '') && !el.textContent?.trim())

function checkboxState(el: Element): boolean {
  if (el.hasAttribute('checked') || el.getAttribute('aria-checked') === 'true') return true
  if (el.getAttribute('aria-checked') === 'false') return false
  const cls = el.getAttribute('class') ?? ''
  // Notion draws a check mark (an svg) in a ticked box.
  return /\b(checkbox-on|checked|is-checked)\b/i.test(cls) || !!el.querySelector('svg')
}

const isMsoMarker = (el: Element) => /mso-list\s*:\s*ignore/i.test(el.getAttribute('style') ?? '')

function inlineNode(node: Node, ctx: Ctx, out: Tok[]): void {
  if (node.nodeType === 3) {
    const text = collapse(node.nodeValue ?? '')
    if (text) out.push({ t: escapeText(text, ctx), f: ctx.fmt })
    return
  }
  if (!isElement(node)) return
  const tag = tagOf(node)
  if (SKIP.has(tag) || tag === 'input' || tag === 'wbr' || isMsoMarker(node)) return
  if (isCheckbox(node)) return
  if (tag === 'br') {
    out.push({ t: ctx.flat ? ' ' : BREAK, f: PLAIN })
    return
  }
  if (tag === 'img') {
    const src = safeUrl(node.getAttribute('src'), ['http:', 'https:'])
    if (src) {
      const alt = collapse(node.getAttribute('alt') ?? '').trim().replace(/[\\[\]]/g, '\\$&')
      out.push({ t: `![${alt}](${src})`, f: PLAIN })
    }
    return
  }
  if (CODE_INLINE.has(tag)) {
    const code = inlineCode(node, ctx)
    if (code) out.push({ t: code, f: ctx.fmt })
    return
  }
  if (tag === 'a') {
    const href = safeUrl(node.getAttribute('href'), ['http:', 'https:', 'mailto:'])
    if (href) {
      const inner: Tok[] = []
      for (const child of Array.from(node.childNodes)) inlineNode(child, { ...ctx, fmt: PLAIN }, inner)
      const label = serialize(inner).replace(/\u0001/g, ' ').replace(/\s+/g, ' ').trim()
      if (label) {
        const bare = (node.textContent ?? '').trim() === (node.getAttribute('href') ?? '').trim()
        out.push({ t: bare ? `<${href}>` : `[${label}](${href})`, f: ctx.fmt })
      }
      return
    }
    // Not a link we can keep. The text stays.
  }
  const next = withFormat(node, ctx)
  // Table pieces and blocks met in a flat spot (a cell, a heading) are separated by a space.
  const block = BLOCK.has(tag)
  if (block) out.push({ t: ' ', f: PLAIN })
  for (const child of Array.from(node.childNodes)) inlineNode(child, next, out)
  if (block) out.push({ t: ' ', f: PLAIN })
}

function mark(text: string, f: Fmt): string {
  if (!f.b && !f.i && !f.s) return text
  const [, lead, body, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!
  if (!body || body === BREAK) return text
  let inner = body
  if (f.i) inner = `*${inner}*`
  if (f.b) inner = `**${inner}**`
  if (f.s) inner = `~~${inner}~~`
  // Markers cannot touch the spaces: `** a **` is not bold.
  return lead + inner + trail
}

/** Joins tokens, wrapping each run of equal formatting once. */
function serialize(tokens: Tok[]): string {
  let out = ''
  for (let i = 0; i < tokens.length; ) {
    const f = tokens[i].f
    let text = ''
    let j = i
    while (j < tokens.length && tokens[j].f.b === f.b && tokens[j].f.i === f.i && tokens[j].f.s === f.s) text += tokens[j++].t
    out += mark(text, f)
    i = j
  }
  return out
}

/** Paragraphs from a run of inline nodes. Two line breaks in a row are a paragraph break. */
function paragraphs(nodes: Node[], ctx: Ctx): string[] {
  const tokens: Tok[] = []
  for (const node of nodes) inlineNode(node, ctx, tokens)
  const text = serialize(tokens).replace(/ {2,}/g, ' ')
  return text
    .split(/\s*\u0001(?:\s*\u0001)+\s*/)
    .map((part) => part.replace(/^[\s\u0001]+|[\s\u0001]+$/g, '').replace(/\s*\u0001\s*/g, '  \n'))
    .filter(Boolean)
    .map((part) => part.split('\n').map(escapeLineStart).join('\n'))
}

/** One line of text, for headings and cells. */
function oneLine(nodes: Node[], ctx: Ctx): string {
  const tokens: Tok[] = []
  for (const node of nodes) inlineNode(node, { ...ctx, flat: true }, tokens)
  return serialize(tokens).replace(/\s+/g, ' ').trim()
}

// ---------------------------------------------------------------- blocks

function codeBlock(pre: Element): string {
  const walk = (node: Node): string => {
    if (node.nodeType === 3) return node.nodeValue ?? ''
    if (!isElement(node)) return ''
    const tag = tagOf(node)
    if (tag === 'br') return '\n'
    const inner = Array.from(node.childNodes).map(walk).join('')
    return (tag === 'div' || tag === 'p') && inner && !inner.endsWith('\n') ? `${inner}\n` : inner
  }
  const text = walk(pre).replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ').replace(/^\n/, '').replace(/\n+$/, '')
  if (!text.trim()) return ''
  const holder = pre.querySelector('code') ?? pre
  const hint = `${pre.getAttribute('class') ?? ''} ${holder.getAttribute('class') ?? ''}`
  const lang = /(?:language|lang|highlight-source)-([\w+#.-]+)/.exec(hint)?.[1] ?? pre.getAttribute('data-language') ?? ''
  const longest = Math.max(0, ...(text.match(/`{3,}/g) ?? []).map((run) => run.length))
  const fence = '`'.repeat(Math.max(3, longest + 1))
  return `${fence}${/^[\w+#.-]+$/.test(lang) ? lang : ''}\n${text}\n${fence}`
}

function findCheckbox(el: Element): boolean | undefined {
  for (const child of Array.from(el.children)) {
    const tag = tagOf(child)
    if (tag === 'ul' || tag === 'ol') continue
    if (isCheckbox(child)) return checkboxState(child)
    const deeper = findCheckbox(child)
    if (deeper !== undefined) return deeper
  }
  return undefined
}

const indent = (text: string, pad: string) => text.split('\n').map((line) => (line ? pad + line : line)).join('\n')

function renderList(list: Element, ctx: Ctx): string {
  const ordered = tagOf(list) === 'ol'
  const start = ordered ? parseInt(list.getAttribute('start') ?? '', 10) || 1 : 1
  const items: Array<{ task: string; blocks: Block[] }> = []
  const lead: string[] = []
  for (const child of Array.from(list.children)) {
    const tag = tagOf(child)
    if (tag === 'li') {
      const blocks = blocksOf(child, ctx)
      // Some apps write the box as a character instead.
      const glyph = /^([☐☑☒✅✔])\s*/.exec(blocks[0]?.text ?? '')
      if (glyph) blocks[0] = { ...blocks[0], text: blocks[0].text.slice(glyph[0].length) }
      const checked = findCheckbox(child) ?? (glyph ? glyph[1] !== '☐' : blocks[0]?.box)
      if (blocks[0]?.box !== undefined) blocks[0] = { text: blocks[0].text }
      items.push({ task: checked === undefined ? '' : checked ? '[x] ' : '[ ] ', blocks })
    } else if (tag === 'ul' || tag === 'ol') {
      // Google Docs nests a sub-list beside its parent item, not inside it.
      const nested = renderList(child, ctx)
      if (!nested) continue
      if (items.length) items[items.length - 1].blocks.push({ text: nested, list: true })
      else lead.push(nested)
    }
  }
  const loose = items.some((item) => item.blocks.filter((b) => !b.list).length > 1)
  const rendered = items.map((item, n) => {
    const prefix = `${ordered ? `${start + n}.` : '-'} `
    const pad = ' '.repeat(prefix.length)
    let text = ''
    item.blocks.forEach((block, k) => {
      const body = k === 0 ? item.task + block.text : block.text
      if (k === 0) text = prefix + indent(body, pad).slice(pad.length)
      else text += (block.list || item.blocks[k - 1].list ? '\n' : '\n\n') + indent(body, pad)
    })
    return text || (prefix + item.task).trimEnd()
  })
  return [...lead, rendered.join(loose ? '\n\n' : '\n')].filter(Boolean).join('\n')
}

function renderTable(table: Element, ctx: Ctx): string {
  const rows: Element[] = []
  const collect = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      const tag = tagOf(child)
      if (tag === 'tr') rows.push(child)
      else if (tag === 'thead' || tag === 'tbody' || tag === 'tfoot') collect(child)
    }
  }
  collect(table)
  const cellCtx: Ctx = { ...ctx, cell: true, flat: true }
  const grid = rows
    .map((row) => {
      const cells: string[] = []
      for (const cell of Array.from(row.children)) {
        const tag = tagOf(cell)
        if (tag !== 'td' && tag !== 'th') continue
        cells.push(oneLine(Array.from(cell.childNodes), cellCtx))
        const span = Math.min(parseInt(cell.getAttribute('colspan') ?? '1', 10) || 1, 50)
        for (let k = 1; k < span; k++) cells.push('')
      }
      return cells
    })
    .filter((cells) => cells.some(Boolean))
  if (!grid.length) return ''
  const width = Math.max(...grid.map((cells) => cells.length))
  const line = (cells: string[]) => `| ${Array.from({ length: width }, (_, k) => cells[k] ?? '').join(' | ')} |`
  return [line(grid[0]), `| ${Array(width).fill('---').join(' | ')} |`, ...grid.slice(1).map(line)].join('\n')
}

// Word writes list items as ordinary paragraphs, tagged `mso-list:l0 level2 lfo1`, with the bullet or number as text.
const isMsoItem = (el: Element) => /mso-list\s*:\s*(?!none)[^;]*\blevel\d|mso-list\s*:\s*l\d/i.test(el.getAttribute('style') ?? '')

function renderMsoList(items: Element[], ctx: Ctx): string {
  const stack: Array<{ level: number; ordered: boolean; n: number; width: number }> = []
  const lines: string[] = []
  for (const el of items) {
    const level = parseInt(/level(\d+)/i.exec(el.getAttribute('style') ?? '')?.[1] ?? '1', 10)
    const markerEl = Array.from(el.querySelectorAll('[style]')).find(isMsoMarker)
    const marker = (markerEl?.textContent ?? '').replace(/[\s\u00a0]+/g, ' ').trim()
    const ordered = /^(\d+|[a-z]|[ivxlcdm]+)[.)]/i.test(marker)
    const text = paragraphs(Array.from(el.childNodes), ctx).join(' ')
    if (!text) continue
    while (stack.length && stack[stack.length - 1].level > level) stack.pop()
    let top = stack[stack.length - 1]
    if (top && top.level === level && top.ordered === ordered) top.n++
    else {
      // A different kind of list at the same level is a new list, and needs a blank line to say so.
      if (top && top.level === level) { stack.pop(); if (!stack.length) lines.push('') }
      top = { level, ordered, n: ordered ? parseInt(marker, 10) || 1 : 1, width: 0 }
      stack.push(top)
    }
    const prefix = `${ordered ? `${top.n}.` : '-'} `
    top.width = prefix.length
    const pad = stack.slice(0, -1).reduce((sum, s) => sum + s.width, 0)
    lines.push(indent(prefix + text, ' '.repeat(pad)).replace(/\n/g, `\n${' '.repeat(prefix.length)}`))
  }
  return lines.join('\n')
}

const task = (b: Block) => `- [${b.box ? 'x' : ' '}] ${b.text}`.trimEnd()

function joinBlocks(blocks: Block[]): string {
  return blocks.reduce((out, b, k) => out + (k ? (b.box !== undefined && blocks[k - 1].box !== undefined ? '\n' : '\n\n') : '') + (b.box === undefined ? b.text : task(b)), '')
}

/** A paragraph that starts with a checkbox is a task item, even outside a list. */
const blockInside = (el: Element) => Array.from(el.querySelectorAll(BLOCK_SELECTOR)).some((b) => !isCheckbox(b))

function blocksOf(parent: Node, ctx: Ctx): Block[] {
  const out: Block[] = []
  let run: Node[] = []
  const flush = () => {
    for (const text of paragraphs(run, ctx)) {
      // Some apps write the box as text: `[ ] a`, `- [x] a`. Escaped, that would show as brackets.
      const box = /^(?:\\- )?\\\[([ xX])\\\]\s+(\S[\s\S]*)$/.exec(text)
      out.push(box ? { text: box[2], box: box[1] !== ' ' } : { text })
    }
    run = []
  }
  const kids = Array.from(parent.childNodes)
  for (let n = 0; n < kids.length; n++) {
    const node = kids[n]
    if (node.nodeType === 3) { run.push(node); continue }
    if (!isElement(node)) continue
    const tag = tagOf(node)
    if (SKIP.has(tag)) continue
    if (isMsoItem(node)) {
      flush()
      const items = [node]
      for (let m = n + 1; m < kids.length; m++) {
        const next = kids[m]
        if (next.nodeType === 3 && !(next.nodeValue ?? '').trim()) continue
        // A blank paragraph does not end the list.
        if (isElement(next) && !isMsoItem(next) && !next.textContent?.replace(/[\s\u00a0]+/g, '') && !next.querySelector('img')) continue
        if (isElement(next) && isMsoItem(next)) { items.push(next); n = m; continue }
        break
      }
      const text = renderMsoList(items, ctx)
      if (text) out.push({ text, list: true })
      continue
    }
    if (BLOCK.has(tag) && tag !== 'li' && !blockInside(node)) {
      const checked = findCheckbox(node)
      if (checked !== undefined) {
        flush()
        const text = paragraphs(Array.from(node.childNodes), ctx).join(' ')
        if (text) out.push({ text, box: checked })
        continue
      }
    }
    if (!BLOCK.has(tag)) {
      if (!node.querySelector(BLOCK_SELECTOR)) { run.push(node); continue }
      // An inline element around blocks (Google Docs wraps the whole page in `<b>`) only passes its formatting down.
      flush()
      out.push(...blocksOf(node, withFormat(node, ctx)))
      continue
    }
    flush()
    if (/^h[1-6]$/.test(tag)) {
      const text = oneLine(Array.from(node.childNodes), { ...ctx, noBold: true, fmt: { ...ctx.fmt, b: false } })
      if (text) out.push({ text: `${'#'.repeat(Number(tag[1]))} ${text.replace(/(\s)(#+)$/, '$1\\$2')}` })
    } else if (tag === 'pre') {
      const text = codeBlock(node)
      if (text) out.push({ text })
    } else if (tag === 'hr') {
      out.push({ text: '---' })
    } else if (tag === 'ul' || tag === 'ol') {
      const text = renderList(node, ctx)
      if (text) out.push({ text, list: true })
    } else if (tag === 'table') {
      const text = renderTable(node, ctx)
      if (text) out.push({ text })
    } else if (tag === 'blockquote') {
      const inner = joinBlocks(blocksOf(node, ctx))
      if (inner) out.push({ text: inner.split('\n').map((line) => (line ? `> ${line}` : '>')).join('\n') })
    } else {
      out.push(...blocksOf(node, withFormat(node, ctx)))
    }
  }
  flush()
  return out
}

// ---------------------------------------------------------------- entry points

/** Clipboard HTML often carries the page around the selection. Only the selection counts. */
function fragment(html: string): string {
  const start = html.search(/<!--\s*StartFragment\s*-->/i)
  if (start < 0) return html
  const end = html.search(/<!--\s*EndFragment\s*-->/i)
  return html.slice(start, end > start ? end : undefined)
}

const parse = (html: string) => new DOMParser().parseFromString(fragment(html), 'text/html')

function convert(doc: Document, options: HtmlToMarkdownOptions): string {
  const ctx: Ctx = { math: options.math ?? true, fmt: PLAIN, flat: false, cell: false, noBold: false }
  return joinBlocks(blocksOf(doc.body, ctx)).trim()
}

/** Converts HTML to markdown. Returns an empty string when nothing is left. */
export function htmlToMarkdown(html: string, options: HtmlToMarkdownOptions = {}): string {
  return convert(parse(html), options)
}

const STRUCTURE = 'h1,h2,h3,h4,h5,h6,ul,ol,table,blockquote,pre,hr,a[href],img,i,em,s,del,strike,code,input[type=checkbox],[role=checkbox],[class*=checkbox]'
const STYLED = /(?:^|;)\s*(?:font-weight\s*:\s*(?:bold|bolder|[6-9]00)|font-style\s*:\s*(?:italic|oblique)|text-decoration(?:-line)?\s*:[^;]*line-through|mso-list\s*:\s*(?!none))/i

/** Whether the clipboard HTML says more than its plain text does. Text pasted from a code editor or terminal arrives as HTML too. */
function hasStructure(doc: Document): boolean {
  if (doc.querySelector(STRUCTURE)) return true
  // Google Docs wraps its whole clipboard in a `<b>` that is not bold.
  if (Array.from(doc.querySelectorAll('b,strong')).some((el) => withFormat(el, { math: true, fmt: PLAIN, flat: false, cell: false, noBold: false }).fmt.b)) return true
  if (doc.querySelectorAll('p').length > 1) return true
  return Array.from(doc.querySelectorAll('[style]')).some((el) => STYLED.test(el.getAttribute('style') ?? ''))
}

/**
 * What to paste for this clipboard HTML, or null to let the plain text through:
 * the HTML is too large, has no formatting worth keeping, or converts to nothing.
 */
export function richPasteMarkdown(html: string, options: HtmlToMarkdownOptions = {}): string | null {
  if (!html || html.length > MAX_HTML_LENGTH) return null
  const doc = parse(html)
  if (!hasStructure(doc)) return null
  return convert(doc, options) || null
}
