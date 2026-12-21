import { Autolink, InlineContext, Table, TaskList, type MarkdownConfig } from '@lezer/markdown'
import { tags } from '@lezer/highlight'

// CJK-friendly emphasis for the editor's Markdown parser.
//
// CommonMark decides whether `**` or `~~` can open or close by looking at the characters on both
// sides of the run. Full-width punctuation such as 「 」 、 。 “ ” counts as punctuation there, and
// punctuation next to a delimiter only works when a space or more punctuation is on the other
// side. CJK text has no spaces, so `これは**「重要」**です` and `他说：**“你好”**然后走了` stay plain text.
//
// This follows the amendment used by markdown-cjk-friendly (tats-u/markdown-cjk-friendly, see
// commonmark-spec#650), which Markdig and GitLab also ship:
//   - a CJK punctuation character does not count as punctuation, and
//   - a CJK character on the far side of the run stands in for the space.
// Other Markdown tools adopted it, so documents behave the same elsewhere.
//
// It only takes over when a CJK character touches the run AND the result differs from CommonMark.
// Everything else is left to the built-in parser, so English text is parsed exactly as before.
//
// Not covered: `_` (intraword underscore is not how CJK text is emphasised; use `*`) and Hangul.
// Korean puts spaces between words and is out of scope here.

// Han, kana (including ー and the iteration marks, which are script-extension kana), Bopomofo,
// CJK symbols and punctuation, CJK compatibility forms, and the full-width and half-width forms.
const CJK = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Bopomofo}\u3000-\u303F\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]/u
const PUNCTUATION = /[\p{S}\p{P}]/u
const WHITESPACE = /^$|\s/
// Standard variation selectors (not the emoji one) and ideographic variation selectors.
const VARIATION = /[\uFE00-\uFE0E]|[\u{E0100}-\u{E01EF}]/u

const isCJK = (ch: string) => CJK.test(ch)

/** The code point that ends `text`, without a variation selector that follows a base character. */
function lastChar(text: string) {
  const chars = Array.from(text)
  let last = chars.pop() ?? ''
  if (VARIATION.test(last) && chars.length) last = chars.pop()!
  return last
}

export interface Flanking { left: boolean; right: boolean }

/** CommonMark's flanking rules, for comparison. */
export function commonMarkFlanking(before: string, after: string): Flanking {
  const pBefore = PUNCTUATION.test(before), pAfter = PUNCTUATION.test(after)
  const sBefore = WHITESPACE.test(before), sAfter = WHITESPACE.test(after)
  return {
    left: !sAfter && (!pAfter || sBefore || pBefore),
    right: !sBefore && (!pBefore || sAfter || pAfter),
  }
}

/** The CJK-friendly rules. Equal to CommonMark's when no CJK character is next to the run. */
export function cjkFlanking(before: string, after: string): Flanking {
  const cjkBefore = isCJK(before), cjkAfter = isCJK(after)
  const pBefore = PUNCTUATION.test(before) && !cjkBefore
  const pAfter = PUNCTUATION.test(after) && !cjkAfter
  const sBefore = WHITESPACE.test(before), sAfter = WHITESPACE.test(after)
  return {
    left: !sAfter && (!pAfter || sBefore || pBefore || cjkBefore),
    right: !sBefore && (!pBefore || sAfter || pAfter || cjkAfter),
  }
}

/** Characters around a delimiter run at document positions `from` to `to`, as whole code points. */
function around(cx: InlineContext, from: number, to: number) {
  const before = lastChar(cx.slice(Math.max(cx.offset, from - 4), from))
  const after = Array.from(cx.slice(to, to + 2))[0] ?? ''
  return { before, after }
}

const StrikethroughDelim = { resolve: 'Strikethrough', mark: 'StrikethroughMark' }

/** `*` and `**`: runs only where CJK changes the answer, otherwise the built-in parser handles it. */
const cjkEmphasis: MarkdownConfig = {
  parseInline: [{
    name: 'CJKEmphasis',
    before: 'Emphasis',
    parse(cx, next, start) {
      if (next !== 42) return -1
      let end = start + 1
      while (cx.char(end) === 42) end++
      const { before, after } = around(cx, start, end)
      if (!isCJK(before) && !isCJK(after)) return -1
      const plain = commonMarkFlanking(before, after), friendly = cjkFlanking(before, after)
      if (plain.left === friendly.left && plain.right === friendly.right) return -1
      // An asterisk run may open if left-flanking and close if right-flanking.
      return cx.addDelimiter(InlineContext.emphasisAsterisk, start, end, friendly.left, friendly.right)
    },
  }],
}

/**
 * GFM's `~~strikethrough~~` with the same rules. The delimiter type is private to
 * `@lezer/markdown`, and its pairs only match their own kind, so the whole parser is replaced.
 */
const cjkStrikethrough: MarkdownConfig = {
  defineNodes: [
    { name: 'Strikethrough', style: { 'Strikethrough/...': tags.strikethrough } },
    { name: 'StrikethroughMark', style: tags.processingInstruction },
  ],
  parseInline: [{
    name: 'Strikethrough',
    parse(cx, next, pos) {
      if (next !== 126 || cx.char(pos + 1) !== 126 || cx.char(pos + 2) === 126) return -1
      const { before, after } = around(cx, pos, pos + 2)
      const { left, right } = cjkFlanking(before, after)
      return cx.addDelimiter(StrikethroughDelim, pos, pos + 2, left, right)
    },
    after: 'Emphasis',
  }],
}

/** GFM with CJK-friendly emphasis and strikethrough. Replaces `GFM` from `@lezer/markdown`. */
export const GFMCJK: MarkdownConfig[] = [Table, TaskList, cjkStrikethrough, Autolink, cjkEmphasis]
