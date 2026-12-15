import { GFM, parser } from '@lezer/markdown'
import { describe, expect, it } from 'vitest'
import { dataTableToMarkdown, toPortableMarkdown } from '../src'
import { parseTableSpec } from '../src/tableSpec'
import { tableSpecToHtml } from '../src/tableMarkdown'

const gfm = parser.configure([GFM])
const table = (spec: object) => JSON.stringify(spec)
const col = (id: string, name: string, type = 'text', extra: object = {}) => ({ id, name, type, ...extra })

/** What the project's own markdown parser makes of it: the number of tables, of columns and of body rows. */
function shape(markdown: string) {
  let tables = 0, columns = 0, rows = 0
  gfm.parse(markdown).iterate({
    enter: (node) => {
      if (node.name === 'Table') tables++
      if (node.name === 'TableHeader') {
        let n = 0
        for (let c = node.node.firstChild; c; c = c.nextSibling) if (c.name === 'TableCell') n++
        columns = n
      }
      if (node.name === 'TableRow') rows++
    },
  })
  return { tables, columns, rows }
}

const books = table({
  title: 'Books',
  columns: [
    col('t', 'Title'),
    col('p', 'Pages', 'number'),
    col('s', 'Status', 'select', { options: [{ id: 'o1', label: 'Reading', color: 'blue' }] }),
    col('d', 'Done', 'checkbox'),
    col('w', 'Due', 'date'),
    col('u', 'Link', 'url'),
  ],
  rows: [
    { id: 'r1', cells: { t: 'Dune', p: 412, s: 'o1', d: true, w: '2026-12-14', u: 'https://example.com/a?b=1' } },
    { id: 'r2', cells: { t: 'Emma', p: 0, d: false } },
  ],
})

describe('dataTableToMarkdown', () => {
  it('writes a titled table with every column type', () => {
    const md = dataTableToMarkdown(books)
    expect(md).toBe([
      '**Books**',
      '',
      '| Title | Pages | Status | Done | Due | Link |',
      '| --- | ---: | --- | --- | --- | --- |',
      '| Dune | 412 | Reading | ☑ | 2026-12-14 | https://example.com/a?b=1 |',
      '| Emma | 0 |  | ☐ |  |  |',
    ].join('\n'))
    expect(shape(md)).toEqual({ tables: 1, columns: 6, rows: 2 })
  })

  it('escapes pipes and turns line breaks into <br>', () => {
    const md = dataTableToMarkdown(table({
      columns: [col('a', 'A|B'), col('b', 'B')],
      rows: [{ id: 'r', cells: { a: 'x | y', b: 'one\ntwo\r\nthree' } }],
    }))
    expect(md).toBe('| A\\|B | B |\n| --- | --- |\n| x \\| y | one<br>two<br>three |')
    expect(shape(md)).toEqual({ tables: 1, columns: 2, rows: 1 })
  })

  it('leaves missing, null and unknown-option cells empty', () => {
    const md = dataTableToMarkdown(table({
      columns: [col('a', 'A'), col('s', 'S', 'select', { options: [{ id: 'o', label: 'Yes', color: 'gray' }] }), col('n', 'N', 'number')],
      rows: [{ id: 'r', cells: { a: null, s: 'gone' } }, { id: 'q', cells: { s: 'o', n: 1.5 } }],
    }))
    expect(md.split('\n').slice(2)).toEqual(['|  |  |  |', '|  | Yes | 1.5 |'])
    expect(shape(md)).toEqual({ tables: 1, columns: 3, rows: 2 })
  })

  it('right-aligns number columns only, and prints numbers as stored', () => {
    const md = dataTableToMarkdown(table({
      columns: [col('a', 'A'), col('n', 'N', 'number'), col('b', 'B')],
      rows: [{ id: 'r', cells: { n: 1234567.891 } }],
    }))
    expect(md.split('\n').slice(1)).toEqual(['| --- | ---: | --- |', '|  | 1234567.891 |  |'])
  })

  it('names an unnamed column, in the language it is given', () => {
    const spec = table({ columns: [col('a', ''), col('b', 'B')], rows: [] })
    expect(dataTableToMarkdown(spec).split('\n')[0]).toBe('| Untitled | B |')
    expect(dataTableToMarkdown(spec, { untitledColumn: 'Sans nom' }).split('\n')[0]).toBe('| Sans nom | B |')
  })

  it('keeps the header and separator for a table with no rows', () => {
    const md = dataTableToMarkdown(table({ columns: [col('a', 'A'), col('b', 'B', 'number')], rows: [] }))
    expect(md).toBe('| A | B |\n| --- | ---: |')
    expect(shape(md)).toEqual({ tables: 1, columns: 2, rows: 0 })
  })

  it('handles a single column', () => {
    const md = dataTableToMarkdown(table({ columns: [col('a', 'Only')], rows: [{ id: 'r', cells: { a: 'x' } }, { id: 'q', cells: { a: 'y' } }] }))
    expect(md).toBe('| Only |\n| --- |\n| x |\n| y |')
    expect(shape(md)).toEqual({ tables: 1, columns: 1, rows: 2 })
  })

  it('leaves a $ alone and never adds a Sum row', () => {
    const md = dataTableToMarkdown(table({ columns: [col('a', 'Price $'), col('n', 'N', 'number')], rows: [{ id: 'r', cells: { a: '$5', n: 3 } }, { id: 'q', cells: { a: '$6', n: 4 } }] }))
    expect(md).toContain('| $5 | 3 |')
    expect(md).not.toMatch(/sum/i)
    expect(md.split('\n')).toHaveLength(4)
  })

  it('returns an empty string for invalid JSON, no columns, or something that is not a table', () => {
    expect(dataTableToMarkdown('{')).toBe('')
    expect(dataTableToMarkdown('')).toBe('')
    expect(dataTableToMarkdown('[]')).toBe('')
    expect(dataTableToMarkdown('{"rows":[]}')).toBe('')
    expect(dataTableToMarkdown('{"columns":[],"rows":[]}')).toBe('')
  })

  it('keeps the order of the columns and rows as stored', () => {
    const md = dataTableToMarkdown(table({ columns: [col('b', 'B'), col('a', 'A')], rows: [{ id: '2', cells: { a: 'a2', b: 'b2' } }, { id: '1', cells: { a: 'a1', b: 'b1' } }] }))
    expect(md.split('\n')).toEqual(['| B | A |', '| --- | --- |', '| b2 | a2 |', '| b1 | a1 |'])
  })
})

describe('the HTML twin', () => {
  const html = (source: string) => {
    const parsed = parseTableSpec(source)
    return 'spec' in parsed ? tableSpecToHtml(parsed.spec) : ''
  }

  it('is a real table with a header, aligned numbers and the same cells', () => {
    expect(html(books)).toBe(
      '<p><strong>Books</strong></p><table><thead><tr><th>Title</th><th style="text-align:right">Pages</th><th>Status</th><th>Done</th><th>Due</th><th>Link</th></tr></thead>' +
      '<tbody><tr><td>Dune</td><td style="text-align:right">412</td><td>Reading</td><td>☑</td><td>2026-12-14</td><td>https://example.com/a?b=1</td></tr>' +
      '<tr><td>Emma</td><td style="text-align:right">0</td><td></td><td>☐</td><td></td><td></td></tr></tbody></table>',
    )
  })

  it('escapes markup in cells, and keeps pipes as they are', () => {
    expect(html(table({ columns: [col('a', '<b>')], rows: [{ id: 'r', cells: { a: 'a|b & <i>\nx' } }] })))
      .toContain('<th>&lt;b&gt;</th></tr></thead><tbody><tr><td>a|b &amp; &lt;i&gt;<br>x</td>')
  })

  it('is empty when there are no columns', () => {
    expect(html('{"columns":[],"rows":[]}')).toBe('')
  })
})

describe('toPortableMarkdown', () => {
  const small = table({ columns: [col('a', 'A')], rows: [{ id: 'r', cells: { a: 'x' } }] })
  const block = (fence = '```') => `${fence}table\n${small}\n${fence}`
  const md = '| A |\n| --- |\n| x |'

  it('replaces each table block and changes nothing else', () => {
    const doc = `# Title\n\nintro  \n\n${block()}\n\nmiddle\n\n${block('~~~')}\n\nend\n`
    expect(toPortableMarkdown(doc)).toBe(`# Title\n\nintro  \n\n${md}\n\nmiddle\n\n${md}\n\nend\n`)
  })

  it('returns a document without tables as it was', () => {
    const doc = 'a\r\n\r\n```js\nlet x\n```\n\n| p | q |\n| - | - |\n'
    expect(toPortableMarkdown(doc)).toBe(doc)
    expect(toPortableMarkdown('')).toBe('')
  })

  it('leaves a table that sits inside another fence', () => {
    const doc = `\`\`\`\`md\n${block()}\n\`\`\`\`\n\n${block()}`
    expect(toPortableMarkdown(doc)).toBe(`\`\`\`\`md\n${block()}\n\`\`\`\`\n\n${md}`)
  })

  it('keeps the indent of a block in a list, and skips quotes, unclosed fences and unreadable JSON', () => {
    const indented = `- item\n\n  \`\`\`table\n  ${small}\n  \`\`\`\n`
    expect(toPortableMarkdown(indented)).toBe('- item\n\n  | A |\n  | --- |\n  | x |\n')
    for (const doc of [`> ${'```'}table\n> ${small}\n> ${'```'}`, `${'```'}table\n${small}\n`, '```table\n{oops\n```', '```table\n```']) {
      expect(toPortableMarkdown(doc)).toBe(doc)
    }
  })

  it('writes the title on its own line', () => {
    const doc = `\`\`\`table\n${table({ title: 'T', columns: [col('a', 'A')], rows: [] })}\n\`\`\`\nafter`
    expect(toPortableMarkdown(doc)).toBe('**T**\n\n| A |\n| --- |\nafter')
  })
})
