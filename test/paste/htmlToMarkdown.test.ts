// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { htmlToMarkdown, MAX_HTML_LENGTH, richPasteMarkdown } from '../../src/paste/htmlToMarkdown'

// Every file in fixtures/ is converted and compared with fixtures/__expected__/<name>.md.
// To add a real clipboard dump: drop its HTML in fixtures/ (name it real-<source>-<what>.html),
// run the tests once to write the .md next to the others, read it, and commit both.
const dir = join(import.meta.dirname, 'fixtures')
describe('fixtures', () => {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.html'))) {
    it(file, async () => {
      const html = readFileSync(join(dir, file), 'utf8')
      await expect(htmlToMarkdown(html)).toMatchFileSnapshot(`./fixtures/__expected__/${file.replace(/\.html$/, '.md')}`)
    })
  }
})

const md = (html: string, math = true) => htmlToMarkdown(html, { math })

describe('structure', () => {
  it('converts headings, paragraphs and breaks', () => {
    expect(md('<h1>A</h1><h6>F</h6><p>one<br>two</p><p>three</p>')).toBe('# A\n\n###### F\n\none  \ntwo\n\nthree')
    expect(md('<p>one<br><br>two</p>')).toBe('one\n\ntwo')
  })

  it('converts inline formatting, and lets whitespace stay outside the markers', () => {
    expect(md('<p><b>a </b><i>b</i> <s>c</s> <del>d</del> <code>e</code></p>')).toBe('**a** *b* ~~c~~ ~~d~~ `e`')
    expect(md('<p><b>a</b><b>b</b> <strong><em>c</em></strong></p>')).toBe('**ab** ***c***')
    expect(md('<p><code>a`b</code> <code>x | y</code></p>')).toBe('``a`b`` `x | y`')
  })

  it('writes nested and numbered lists, and tasks', () => {
    expect(md('<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>')).toBe('- a\n  - b\n- c')
    expect(md('<ol start="3"><li>a<ol><li>b</li></ol></li><li>c</li></ol>')).toBe('3. a\n   1. b\n4. c')
    expect(md('<ul><li><input type=checkbox> a</li><li><input type=checkbox checked> b</li></ul>')).toBe('- [ ] a\n- [x] b')
    expect(md('<ul><li><p>a</p><p>b</p></li><li>c</li></ul>')).toBe('- a\n\n  b\n\n- c')
  })

  it('writes quotes, rules and code blocks', () => {
    expect(md('<blockquote><p>a</p><p>b</p></blockquote><hr>')).toBe('> a\n>\n> b\n\n---')
    expect(md('<pre><code class="language-js">a\n```\nb</code></pre>')).toBe('````js\na\n```\nb\n````')
    expect(md('<pre>a<br>b</pre>')).toBe('```\na\nb\n```')
  })

  it('writes tables as pipe tables', () => {
    expect(md('<table><tr><th>a|b</th><th>c</th></tr><tr><td>1<br>2</td><td colspan=2>x</td></tr></table>'))
      .toBe('| a\\|b | c |  |\n| --- | --- | --- |\n| 1 2 | x |  |')
    expect(md('<table><tbody><tr><td>only</td></tr></tbody></table>')).toBe('| only |\n| --- |')
    expect(md('<table><tr><td></td></tr></table>')).toBe('')
  })
})

describe('checkboxes', () => {
  const todo = '- [ ] a\n- [x] b'
  it.each(Object.entries({
    'checkbox classes': '<ul class="to-do-list"><li><div class="checkbox checkbox-off"></div><span>a</span></li><li><div class="checkbox checkbox-on"></div><span>b</span></li></ul>',
    'a check mark svg in the box': '<ul><li><span class="checkbox"></span> a</li><li><span class="checkbox"><svg viewBox="0 0 14 14"><path d="M"/></svg></span> b</li></ul>',
    'ARIA checkboxes outside a list': '<div><div role="checkbox" aria-checked="false"></div><span>a</span></div><div><div role="checkbox" aria-checked="true"></div><span>b</span></div>',
    'inputs in paragraphs': '<p><input type="checkbox"> a</p><p><input type="checkbox" checked> b</p>',
    'text in a list item': '<ul><li>[ ] a</li><li>[x] b</li></ul>',
    'text in paragraphs': '<p>[ ] a</p><p>[X] b</p>',
    'text with its own bullet': '<p>- [ ] a</p><p>- [x] b</p>',
    'a character': '<ul><li>☐ a</li><li>☑ b</li></ul>',
  }) as Array<[string, string]>)('reads %s', (_name, html) => {
    expect(richPasteMarkdown(html)).toBe(todo)
  })
})

describe('links and images', () => {
  it('keeps http, https and mailto links and drops the rest, keeping their text', () => {
    expect(md('<a href="https://a.test/x y">t</a> <a href="mailto:a@b.c">m</a> <a href="javascript:alert(1)">j</a> <a href=" jav&#x0A;ascript:alert(1)">k</a> <a href="ftp://x">f</a> <a href="/rel">r</a> <a href="vbscript:x">v</a>'))
      .toBe('[t](https://a.test/x%20y) [m](mailto:a@b.c) j k f r v')
  })

  it('keeps http and https images only', () => {
    expect(md('<img src="https://a.test/i.png" alt="x"><img src="data:image/png;base64,AA"><img src="javascript:x"><img src="//a.test/i.png">')).toBe('![x](https://a.test/i.png)')
  })

  it('writes a link whose text is its address as an autolink', () => {
    expect(md('<a href="https://a.test">https://a.test</a>')).toBe('<https://a.test>')
  })
})

describe('escaping', () => {
  it('escapes what would change meaning', () => {
    expect(md('<p># a</p><p>- b</p><p>+ c</p><p>&gt; d</p><p>1. e</p><p>2) f</p>')).toBe('\\# a\n\n\\- b\n\n\\+ c\n\n\\> d\n\n1\\. e\n\n2\\) f')
    expect(md('<p>*a* _b_ `c` [d] ~~e~~ ==f== &lt;b&gt; \\ \\* &amp;amp;</p>')).toBe('\\*a\\* \\_b\\_ \\`c\\` \\[d\\] \\~\\~e\\~\\~ =\\=f=\\= \\<b> \\ \\\\\\* \\&amp;'.replace('\\ \\\\', '\\ \\\\'))
    expect(md('<p>2 * 3, snake_case, a_b_c</p>')).toBe('2 * 3, snake_case, a_b_c')
    expect(md('<p>---</p><p>===</p>')).toBe('\\---\n\n=\\==')
  })

  it('escapes dollars while math is on, and not otherwise', () => {
    expect(md('<p>$5 and $10</p>')).toBe('\\$5 and \\$10')
    expect(md('<p>$5 and $10</p>', false)).toBe('$5 and $10')
  })
})

describe('sources', () => {
  it('does not turn a Google Docs wrapper into bold', () => {
    const out = md('<b style="font-weight:normal" id="docs-internal-guid-x"><p><span style="font-weight:700">a</span><span> b</span></p></b>')
    expect(out).toBe('**a** b')
  })

  it('reads Word lists and skips its markers and empty paragraphs', () => {
    const out = md(`<p class=MsoListParagraph style="mso-list:l0 level1 lfo1"><span style="mso-list:Ignore">·&nbsp;</span>a<o:p></o:p></p>
      <p class=MsoNormal><o:p>&nbsp;</o:p></p>
      <p class=MsoListParagraph style="mso-list:l0 level2 lfo1"><span style="mso-list:Ignore">1.&nbsp;</span>b<o:p></o:p></p>`)
    expect(out).toBe('- a\n  1. b')
  })

  it('keeps only the fragment between the clipboard markers', () => {
    expect(md('<p>before</p><!--StartFragment--><h1>in</h1><!--EndFragment--><p>after</p>')).toBe('# in')
  })
})

describe('richPasteMarkdown', () => {
  it('leaves plain text alone', () => {
    expect(richPasteMarkdown('<div style="font-family:monospace;white-space:pre"><div>const a = 1</div><div>b()</div></div>')).toBeNull()
    expect(richPasteMarkdown('<span>just words</span>')).toBeNull()
    expect(richPasteMarkdown('')).toBeNull()
  })

  it('converts anything with structure', () => {
    expect(richPasteMarkdown('<p>a</p><p>b</p>')).toBe('a\n\nb')
    expect(richPasteMarkdown('<span style="font-weight:700">a</span>')).toBe('**a**')
    expect(richPasteMarkdown('<b style="font-weight:normal">a</b>')).toBeNull()
  })

  it('falls back to plain text for very large HTML', () => {
    expect(richPasteMarkdown(`<h1>${'a'.repeat(MAX_HTML_LENGTH)}</h1>`)).toBeNull()
  })

  it('stays inert: nothing in the HTML runs or loads', () => {
    ;(globalThis as { ran?: boolean }).ran = false
    const out = richPasteMarkdown('<img src=x onerror="globalThis.ran=true"><script>globalThis.ran=true</script><b>ok</b>')
    expect(out).toBe('**ok**')
    expect((globalThis as { ran?: boolean }).ran).toBe(false)
  })
})
