// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import rehypeStringify from 'rehype-stringify'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { describe, expect, it } from 'vitest'
import remarkDefault, { remarkInkwellBlocks } from '../src/remark'
import { CHART_FALLBACKS } from '../src/staticChart'

const render = (markdown: string) =>
  String(unified().use(remarkParse).use(remarkInkwellBlocks).use(remarkRehype).use(rehypeStringify).processSync(markdown))

/** What a browser makes of the output: any element or attribute that came from the JSON would show here. */
const dom = (html: string) => new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
const injected = (html: string) => {
  const doc = dom(html)
  return {
    elements: doc.querySelectorAll('img, script, style, iframe, a, foreignObject').length,
    handlers: [...doc.querySelectorAll('*')].filter((e) => e.getAttributeNames().some((a) => a.startsWith('on'))).length,
  }
}

const fence = (lang: string, body: object | string, ticks = '```') =>
  `${ticks}${lang}\n${typeof body === 'string' ? body : JSON.stringify(body, null, 2)}\n${ticks}`

const chart = (type: string, extra: object = {}) =>
  fence('chart', { type, title: 'Sales', labels: ['Mon', 'Tue', 'Wed'], datasets: [{ label: 'Online', data: [10, 20, 15] }, { label: 'Shop', data: [5, 8, 12] }], ...extra })

describe('exports', () => {
  it('has a default and a named export', () => {
    expect(remarkDefault).toBe(remarkInkwellBlocks)
  })
})

describe('charts', () => {
  it.each(['bar', 'line', 'area'])('draws a %s chart with a title, legend and text alternative', (type) => {
    const html = render(chart(type))
    expect(html).toContain(`<figure class="inkwell-chart inkwell-chart-${type}"`)
    expect(html).toContain('<figcaption class="inkwell-chart-title"')
    expect(html).toContain('>Sales</figcaption>')
    expect(html).toContain('<svg viewBox="0 0 640 260" role="img"')
    expect(html).toContain('aria-label="')
    expect(html).toContain('Online: Mon 10, Tue 20, Wed 15.')
    expect(html).toContain('Shop: Mon 5, Tue 8, Wed 12.')
    expect(html).toContain('<ul class="inkwell-chart-legend"')
    expect(html).toContain('</span>Online</li>')
    expect(html).toContain('</span>Shop</li>')
    expect(html).not.toContain('```')
    if (type === 'bar') expect(html.match(/<path /g)).toHaveLength(6)
    else expect(html.match(/<circle /g)).toHaveLength(6)
    if (type === 'area') expect(html).toContain('opacity:.15')
    if (type !== 'bar') expect(html).toContain('stroke-width:2')
  })

  it.each(['pie', 'donut'])('draws a %s chart from the first dataset, with the categories as legend', (type) => {
    const html = render(chart(type))
    expect(html).toContain(`inkwell-chart-${type}`)
    expect(html).toContain('<svg viewBox="0 0 220 220"')
    expect(html.match(/<path /g)).toHaveLength(3)
    expect(html).toContain('Mon: 10 (22%)')
    expect(html).toContain('Values: Mon 10, Tue 20, Wed 15.')
    expect(html).not.toContain('Shop')
    expect(html).toContain('</span>Tue</li>')
    // A donut has an inner arc, a pie goes to the centre.
    expect(html.includes('M110,110 L')).toBe(type === 'pie')
  })

  it('uses the editor theme colours with a fallback', () => {
    const html = render(chart('bar'))
    expect(html).toContain('fill:var(--ink-chart-1,#2a78d6)')
    expect(html).toContain('background:var(--ink-chart-2,#eb6834)')
  })

  it('keeps the fallbacks in step with the light theme in styles.css', () => {
    const css = readFileSync('src/styles.css', 'utf8')
    const light = [...css.matchAll(/--ink-chart-(\d): var\(--ink-auto-chart-\d, (#[0-9a-f]{6})\)/g)].slice(0, 8)
    expect(light.map((m) => m[2])).toEqual(CHART_FALLBACKS)
  })

  it('draws at most eight series and says so', () => {
    const datasets = Array.from({ length: 10 }, (_, i) => ({ label: `S${i + 1}`, data: [i + 1, i + 2] }))
    const html = render(fence('chart', { type: 'line', labels: ['a', 'b'], datasets }))
    expect(html.match(/<circle /g)).toHaveLength(16)
    expect(html).toContain('</span>S8</li>')
    expect(html).not.toContain('S9')
    expect(html).toContain('Showing the first 8 of 10 series.')
    expect(html).not.toContain('--ink-chart-9')
  })

  it('names unlabelled series and shows no legend for a single series', () => {
    const one = render(fence('chart', { type: 'bar', labels: ['a'], datasets: [{ data: [3] }] }))
    expect(one).not.toContain('inkwell-chart-legend')
    expect(one).not.toContain('<figcaption')
    expect(one).toContain('Series 1: a 3.')
    const two = render(fence('chart', { type: 'bar', labels: ['a'], datasets: [{ data: [3] }, { data: [4] }] }))
    expect(two).toContain('</span>Series 2</li>')
  })

  it('handles negative values, zeros and an all-zero pie', () => {
    expect(render(fence('chart', { type: 'bar', labels: ['a', 'b'], datasets: [{ data: [-5, 0] }] }))).toContain('<figure')
    const zero = render(fence('chart', { type: 'pie', labels: ['a', 'b'], datasets: [{ data: [0, 0] }] }))
    expect(zero).toContain('a: 0 (0%)')
    expect(zero).not.toContain('NaN')
  })

  it('summarises a long series', () => {
    const labels = Array.from({ length: 20 }, (_, i) => `L${i}`)
    const html = render(fence('chart', { type: 'line', labels, datasets: [{ label: 'x', data: labels.map((_, i) => i) }] }))
    expect(html).toContain('L11 11, and 8 more.')
  })

  it('is deterministic', () => {
    expect(render(chart('donut'))).toBe(render(chart('donut')))
    expect(render(fence('chart', { type: 'bar', labels: ['a'], datasets: [{ data: [12345.678] }] }))).toContain('a: 12,345.68')
  })
})

describe('tables', () => {
  const spec = {
    title: 'Reading list',
    columns: [
      { id: 'c1', name: 'Title', type: 'text' },
      { id: 'c2', name: 'Pages', type: 'number' },
      { id: 'c3', name: 'Status', type: 'select', options: [{ id: 'o1', label: 'Reading', color: 'blue' }] },
      { id: 'c4', name: 'Owned', type: 'checkbox' },
      { id: 'c5', name: 'Started', type: 'date' },
      { id: 'c6', name: 'Link', type: 'url' },
      { id: 'c7', name: '', type: 'text' },
    ],
    rows: [
      { id: 'r1', cells: { c1: 'Dune', c2: 412, c3: 'o1', c4: true, c5: '2026-01-02', c6: 'https://example.com', c7: 'a\nb' } },
      { id: 'r2', cells: { c1: 'Emma', c2: 0, c3: 'gone', c4: false } },
      { id: 'r3', cells: {} },
    ],
  }

  it('renders every column type like Copy as Markdown', () => {
    const html = render(fence('table', spec))
    expect(html).toContain('<p><strong>Reading list</strong></p>')
    expect(html).toContain('<th>Title</th>')
    expect(html).toContain('<th align="right">Pages</th>')
    expect(html).toContain('<th>Untitled</th>')
    expect(html).toContain('<td>Dune</td>')
    expect(html).toContain('<td align="right">412</td>')
    expect(html).toContain('<td align="right">0</td>')
    expect(html).toContain('<td>Reading</td>')
    expect(html).toContain('<td>☑</td>')
    expect(html).toContain('<td>☐</td>')
    expect(html).toContain('<td>2026-01-02</td>')
    expect(html).toContain('<td>https://example.com</td>')
    expect(html).toContain('<td>a<br>\nb</td>')
    // A deleted option and a missing cell are empty.
    expect(html).toContain('<td align="right">0</td>\n<td></td>')
    expect(html.match(/<tr>/g)).toHaveLength(4)
  })

  it('leaves the Sum row out', () => {
    const html = render(fence('table', spec))
    expect(html).not.toContain('Sum')
    expect(html).not.toContain('<tfoot')
    expect(html).not.toContain('412 ')
  })

  it('renders a table with columns and no rows as a header only', () => {
    const html = render(fence('table', { columns: [{ id: 'a', name: 'A', type: 'text' }], rows: [] }))
    expect(html).toContain('<thead>')
    expect(html).toContain('<th>A</th>')
    expect(html).not.toContain('<tbody>')
    expect(html).not.toContain('<strong>')
  })

  it('leaves a table with no columns as a code block, as Copy as Markdown does', () => {
    const html = render(fence('table', { columns: [], rows: [] }))
    expect(html).toContain('<pre><code class="language-table">')
    expect(html).not.toContain('<table')
  })

  it('treats a non-array rows value like no rows', () => {
    expect(render(fence('table', { columns: [{ id: 'a', name: 'A' }], rows: 5 }))).toContain('<th>A</th>')
  })
})

describe('blocks that stay as they are', () => {
  const stays = (markdown: string, tag = 'language-') => {
    const html = render(markdown)
    expect(html).toContain('<pre><code')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('<svg')
    expect(html).toContain(tag)
    return html
  }

  it('invalid JSON', () => {
    stays(fence('chart', '{ nope'))
    stays(fence('table', '{ nope'))
    stays(fence('table', ''))
    stays(fence('table', '[1, 2]'))
    stays(fence('table', '{"rows": []}'))
  })

  it('an unknown chart type, bad labels or bad data', () => {
    stays(chart('radar'))
    stays(fence('chart', { type: 'bar', labels: [], datasets: [{ data: [] }] }))
    stays(fence('chart', { type: 'bar', labels: ['a'], datasets: [{ data: ['x'] }] }))
    stays(fence('chart', { type: 'bar', labels: ['a'], datasets: [] }))
    stays(fence('chart', 'null'))
  })

  it('a block inside a quote', () => {
    const html = stays(`> ${fence('table', { columns: [{ id: 'a', name: 'A' }], rows: [] }).replace(/\n/g, '\n> ')}`)
    expect(html).toContain('<blockquote>')
    stays(`> ${chart('bar').replace(/\n/g, '\n> ')}`)
    stays(`> a\n>\n> - ${chart('bar').replace(/\n/g, '\n>   ')}`)
  })

  it('a block inside another fence', () => {
    const inner = fence('table', { columns: [{ id: 'a', name: 'A' }], rows: [] })
    const html = render(fence('markdown', inner, '````'))
    expect(html).toContain('<pre><code class="language-markdown">')
    expect(html).toContain('```table')
    expect(html).not.toContain('<table')
    stays(fence('text', chart('pie'), '~~~~'))
  })

  it('other words after the language', () => {
    stays('```table title\n{"columns":[{"id":"a","name":"A"}],"rows":[]}\n```')
  })

  it('other languages', () => {
    stays(fence('json', { type: 'bar', labels: ['a'], datasets: [{ data: [1] }] }))
  })

  it('matches the language in any case, and accepts ~~~', () => {
    expect(render(chart('bar').replace('```chart', '```Chart'))).toContain('<svg')
    expect(render(fence('table', { columns: [{ id: 'a', name: 'A' }], rows: [] }, '~~~'))).toContain('<table>')
  })
})

describe('untrusted text', () => {
  const evil = '<img src=x onerror=alert(1)></svg><script>alert(2)</script>"\'&'

  it('is escaped in a table', () => {
    const html = render(fence('table', {
      title: evil,
      columns: [{ id: 'a', name: evil, type: 'select', options: [{ id: 'o', label: evil, color: 'x' }] }, { id: 'b', name: 'B', type: 'text' }],
      rows: [{ id: 'r', cells: { a: 'o', b: evil } }],
    }))
    expect(injected(html)).toEqual({ elements: 0, handlers: 0 })
    expect(html).toContain('&#x3C;img src=x onerror=alert(1)>')
    expect(dom(html).querySelectorAll('table')).toHaveLength(1)
  })

  it.each(['bar', 'pie'])('is escaped in a %s chart', (type) => {
    const html = render(fence('chart', { type, title: evil, labels: [evil, 'b'], datasets: [{ label: evil, data: [1, 2] }, { label: 'x', data: [1, 2] }] }))
    expect(injected(html)).toEqual({ elements: 0, handlers: 0 })
    const doc = dom(html)
    expect(doc.querySelectorAll('svg')).toHaveLength(1)
    expect(doc.querySelectorAll('figure')).toHaveLength(1)
    // The text comes back out unchanged, as text and as an attribute.
    expect(doc.querySelector('figcaption')?.textContent).toBe(evil)
    expect(doc.querySelector('svg')?.getAttribute('aria-label')).toContain(evil)
    expect(doc.querySelector('li')?.textContent).toBe(evil)
  })

  it('cannot reach the markup through numbers or the type', () => {
    expect(render(fence('chart', { type: 'bar" onload="x', labels: ['a'], datasets: [{ data: [1] }] }))).toContain('language-chart')
    const html = render(fence('chart', { type: 'bar', labels: ['a'], datasets: [{ data: ['1e3'] }] }))
    expect(html).toContain('a: 1,000')
    expect(html).not.toContain('1e3')
  })
})

describe('whole documents', () => {
  it('mixes blocks with ordinary markdown', () => {
    const doc = [
      '# Report', '', 'Some *text* with a [link](https://example.com).', '',
      fence('chart', { type: 'bar', title: 'A', labels: ['x'], datasets: [{ data: [1] }] }), '',
      '- item one', `- item two\n\n  ${fence('table', { columns: [{ id: 'a', name: 'Cell', type: 'text' }], rows: [] }).replace(/\n/g, '\n  ')}`, '',
      '```ts\nconst x = 1\n```', '',
      fence('chart', 'broken'), '',
      fence('chart', { type: 'donut', title: 'B', labels: ['x', 'y'], datasets: [{ data: [1, 3] }] }), '',
      fence('table', { title: 'T', columns: [{ id: 'a', name: 'N', type: 'number' }], rows: [{ id: 'r', cells: { a: 7 } }] }), '',
      'The end.',
    ].join('\n')
    const html = render(doc)
    expect(html).toMatch(/^<h1>Report<\/h1>/)
    expect(html).toContain('<a href="https://example.com">link</a>')
    expect(html.match(/<figure/g)).toHaveLength(2)
    expect(html.match(/<table>/g)).toHaveLength(2)
    expect(html).toContain('<code class="language-ts">const x = 1')
    expect(html).toContain('<code class="language-chart">broken')
    expect(html).toContain('item one')
    expect(html).toMatch(/The end\.<\/p>$/)
    // Order is kept.
    const at = (s: string) => html.indexOf(s)
    expect(at('Report')).toBeLessThan(at('inkwell-chart-bar'))
    expect(at('inkwell-chart-bar')).toBeLessThan(at('<th>Cell</th>'))
    expect(at('<th>Cell</th>')).toBeLessThan(at('language-ts'))
    expect(at('language-ts')).toBeLessThan(at('inkwell-chart-donut'))
    expect(at('inkwell-chart-donut')).toBeLessThan(at('<th align="right">N</th>'))
  })

  it('does nothing to a document without blocks', () => {
    const plain = unified().use(remarkParse).use(remarkRehype).use(rehypeStringify).processSync('# a\n\n```js\nx\n```').toString()
    expect(render('# a\n\n```js\nx\n```')).toBe(plain)
  })

  it('can run twice on the same tree', () => {
    const processor = unified().use(remarkParse).use(remarkInkwellBlocks).use(remarkRehype).use(rehypeStringify)
    const md = chart('line')
    expect(String(processor.processSync(md))).toBe(String(processor.processSync(md)))
  })
})

describe('the entry', () => {
  it('imports only its own modules at run time', () => {
    const files = ['remark', 'staticChart', 'tableGrid', 'tableSpec', 'chartSpec']
    for (const file of files) {
      const source = readFileSync(`src/${file}.ts`, 'utf8')
      const specifiers = [...source.matchAll(/^import (?!type)[^;]*? from '([^']+)'/gm)].map((m) => m[1])
      for (const specifier of specifiers) expect(specifier, file).toMatch(/^\.\/\w+\.js$/)
    }
  })
})
