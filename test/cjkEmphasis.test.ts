import { describe, expect, it } from 'vitest'
import { parser as stock, GFM } from '@lezer/markdown'
import { markdownLanguage } from '../src/markdownSupport'
import { cjkFlanking, commonMarkFlanking } from '../src/cjkEmphasis'

/** Names and text of the inline emphasis nodes in a one-line document. */
function nodes(parser: { parse(s: string): any }, doc: string) {
  const out: string[] = []
  parser.parse(doc).iterate({
    enter: (n: any) => {
      if (['Emphasis', 'StrongEmphasis', 'Strikethrough'].includes(n.name)) out.push(`${n.name}:${doc.slice(n.from, n.to)}`)
    },
  })
  return out
}
const ours = (doc: string) => nodes(markdownLanguage.parser, doc)
const gfm = (doc: string) => nodes(stock.configure(GFM), doc)

describe('CJK emphasis', () => {
  it.each([
    ['这是**重点**文字', ['StrongEmphasis:**重点**']],
    ['**こんにちは**です', ['StrongEmphasis:**こんにちは**']],
    ['*注意*：这是重点', ['Emphasis:*注意*']],
    ['~~删除~~文字', ['Strikethrough:~~删除~~']],
  ])('keeps working: %s', (doc, expected) => {
    expect(gfm(doc)).toEqual(expected) // already fine in stock CommonMark
    expect(ours(doc)).toEqual(expected)
  })

  it.each([
    ['**「こんにちは」**です', ['StrongEmphasis:**「こんにちは」**']],
    ['これは**「重要」**です', ['StrongEmphasis:**「重要」**']],
    ['他说：**“你好”**然后走了', ['StrongEmphasis:**“你好”**']],
  ])('now works: %s', (doc, expected) => {
    expect(gfm(doc)).toEqual([]) // the bug
    expect(ours(doc)).toEqual(expected)
  })

  it('handles single asterisks and strikethrough next to CJK punctuation', () => {
    expect(ours('这是*「重点」*文字')).toEqual(['Emphasis:*「重点」*'])
    expect(ours('这是~~「删除」~~文字')).toEqual(['Strikethrough:~~「删除」~~'])
    expect(gfm('这是~~「删除」~~文字')).toEqual([])
  })

  it('handles full-width brackets and a variation selector', () => {
    expect(ours('看**（注意）**吧')).toEqual(['StrongEmphasis:**（注意）**'])
    expect(ours('葛\u{E0100}**「x」**')).toEqual(['StrongEmphasis:**「x」**'])
  })

  it('handles astral Han characters', () => {
    expect(ours('𠮷**「野家」**𠮷')).toEqual(['StrongEmphasis:**「野家」**'])
  })

  it('pairs a CJK-adjusted delimiter with a plain one', () => {
    expect(ours('**「a」** 和 **b**')).toEqual(['StrongEmphasis:**「a」**', 'StrongEmphasis:**b**'])
    expect(ours('~~「删除」~~ ~~plain~~')).toEqual(['Strikethrough:~~「删除」~~', 'Strikethrough:~~plain~~'])
  })

  it('does not emphasise across a space-less stray star', () => {
    expect(ours('中 * 文 * 字')).toEqual([])
  })
})

// For English the editor must parse exactly like stock CommonMark + GFM.
describe('English is unchanged', () => {
  const cases: [string, string[]][] = [
    ['**bold**text', ['StrongEmphasis:**bold**']],
    ['snake_case_words', []],
    ['2*3*4', ['Emphasis:*3*']],
    ['a * b * c', []],
    ['say **"hi"** now', ['StrongEmphasis:**"hi"**']],
    ['**"hi"**now', []],
    ['(**bold**)', ['StrongEmphasis:**bold**']],
    ['*a*, then ~~b~~.', ['Emphasis:*a*', 'Strikethrough:~~b~~']],
    ['**(x)**y', []],
    ['café**bold**', ['StrongEmphasis:**bold**']],
    ['naïve ~~x~~y', ['Strikethrough:~~x~~']],
  ]
  it.each(cases)('%s', (doc, expected) => {
    expect(ours(doc)).toEqual(expected)
    expect(ours(doc)).toEqual(gfm(doc))
  })

  it('flanking is identical for ASCII and Latin neighbours', () => {
    const chars = ['a', 'Z', '1', ' ', '', '.', '"', '(', ')', '_', '-', 'é', '—', '¡', '€']
    for (const b of chars) for (const a of chars) expect(cjkFlanking(b, a)).toEqual(commonMarkFlanking(b, a))
  })
})
