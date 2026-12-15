// Prints the test documents to PDF in Chromium and checks the result with poppler.
//
//   pnpm print-check              all cases
//   pnpm print-check --keep dir   also leave the PDFs and page images in dir, to look at
//
// Needs Chromium for playwright-core (`pnpm exec playwright-core install chromium`) and poppler (pdftotext,
// pdfinfo, pdftoppm). It drives playground/print.html, which shows the editor in a plain page.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const keepAt = process.argv.includes('--keep') ? process.argv[process.argv.indexOf('--keep') + 1] : null
const out = keepAt ?? mkdtempSync(join(tmpdir(), 'ink-print-'))
mkdirSync(out, { recursive: true })

const fixture = readFileSync(new URL('../test/print/fixture.md', import.meta.url), 'utf8')
const headings = [...fixture.matchAll(/^#{1,6} +(.+)$/gm)].map((m) => m[1].trim())

const tool = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 })
const pageCount = (pdf) => Number(/Pages:\s+(\d+)/.exec(tool('pdfinfo', pdf))[1])
const pageText = (pdf, n) => tool('pdftotext', '-f', String(n), '-l', String(n), '-layout', pdf, '-')
const lines = (text) => text.split('\n').map((l) => l.trim()).filter(Boolean)

/** Median brightness (0-255) of a page, so a dark theme that leaks into print shows up. Text barely moves a median. */
function brightness(pdf, n) {
  tool('pdftoppm', '-r', '20', '-f', String(n), '-l', String(n), '-singlefile', pdf, join(out, 'bright'))
  const ppm = readFileSync(join(out, 'bright.ppm'))
  const header = /^P6\s+(\d+)\s+(\d+)\s+255\s/.exec(ppm.subarray(0, 40).toString('latin1'))
  const histogram = new Array(256).fill(0)
  const data = ppm.subarray(header[0].length)
  for (const byte of data) histogram[byte]++
  let seen = 0
  for (let level = 0; level < 256; level++) if ((seen += histogram[level]) >= data.length / 2) return level
  return 255
}

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? ` (${detail})` : ''}`)
}

const server = await createServer({ configFile: 'playground/vite.config.ts', server: { port: 0 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()

/** The documented limit: a host that clips with overflow: hidden cuts the print off, and this proves the README is not guessing. */
async function clippedHostCase() {
  console.log('\n300 paragraphs, live mode, in an app shell with overflow: hidden (expected to be cut off)')
  const { pdf, pages } = await render('clipped-host', { doc: 'long', host: 'clipped' })
  const all = Array.from({ length: pages }, (_, i) => pageText(pdf, i + 1)).join('\n')
  check('it is cut off, as the README says', !all.includes('PARAGRAPH-END-MARKER'))
}

async function render(name, query, { viaRef = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${base}print.html?${new URLSearchParams(query)}`)
  await page.waitForFunction(() => window.__ready)
  await page.waitForTimeout(600)
  const head = () => page.evaluate(() => window.__view.state.selection.main.head)
  const before = await head()
  let printCalls = 0
  if (viaRef) {
    // ref.print() waits for late content and then calls window.print(), which is stubbed here; the PDF is taken straight after.
    printCalls = await page.evaluate(async () => { let calls = 0; window.print = () => { calls++ }; await window.__print(); return calls })
  }
  const pdf = join(out, `${name}.pdf`)
  await page.pdf({ path: pdf, format: 'A4', printBackground: true, margin: { top: '15mm', bottom: '15mm', left: '15mm', right: '15mm' } })
  const after = await head()
  await page.close()
  tool('pdftoppm', '-r', '60', '-png', pdf, join(out, name))
  return { pdf, pages: pageCount(pdf), errors, caretKept: before === after, printCalls }
}

const sensible = (pdf, pages) => {
  const blank = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => pageText(pdf, n).replace(/\s/g, '').length < 30)
  return blank
}

async function fixtureCase(label, query) {
  console.log(`\n${label}`)
  const { pdf, pages, errors, caretKept } = await render(label.replace(/\W+/g, '-'), { doc: 'fixture', ...query })
  const live = query.mode !== 'source'
  const text = Array.from({ length: pages }, (_, i) => pageText(pdf, i + 1))
  check('no page errors', errors.length === 0, errors.join('; '))
  check(`page count is sensible (${pages})`, pages >= 5 && pages <= 14)
  check('no blank pages', sensible(pdf, pages).length === 0, `blank: ${sensible(pdf, pages)}`)
  const stranded = text
    .map((t, i) => [i + 1, lines(t).at(-1)?.replace(/^#+\s*/, '')])
    .filter(([, last]) => headings.includes(last))
  check('no page ends on a heading', stranded.length === 0, stranded.map(([n, l]) => `page ${n}: ${l}`).join('; '))
  const missing = headings.filter((h) => !text.join('\n').includes(h))
  check('every heading is printed', missing.length === 0, missing.join(', '))
  check('the last paragraph is printed', text.join('\n').includes('The final paragraph of the fixture.'))
  check('white page, even in dark theme', brightness(pdf, 1) > 250, `median brightness ${brightness(pdf, 1)}`)
  check('the caret is back where it was', caretKept)
  if (live) {
    const all = text.join('\n')
    check('no ** or $$ markers', !all.includes('**') && !all.includes('$$'), (all.match(/.*(\*\*|\$\$).*/) ?? [''])[0].trim())
    const withRows = text.map((t, i) => [i + 1, /Row \d+ item name/.test(t)]).filter(([, has]) => has).map(([n]) => n)
    const noHeader = withRows.filter((n) => !/Item\s+Qty\s+Price\s+Notes/.test(text[n - 1]))
    check(`table header repeats on its ${withRows.length} pages`, withRows.length >= 2 && noHeader.length === 0, `no header on ${noHeader}`)
    check('data table is printed as text, with its sum', /Task\s+Status/.test(all) && /Sum\s+168/.test(all.replace(/\n\s*/g, ' ')))
    check('math, chart and alert are rendered', /1\s*3|⁄/.test(all) && all.includes('Signups') && all.includes('An alert that must not split'))
    check('no editor chrome', !/Add column|New row|Copy|Remove row|Show data/i.test(all))
  } else {
    check('source mode prints the raw markdown', text.join('\n').includes('## Long paragraph') && text.join('\n').includes('**bold**'))
  }
}

async function refPrintCase() {
  const label = 'fixture, live mode, printed through ref.print()'
  console.log(`\n${label}`)
  const { pdf, pages, errors, printCalls } = await render('ref-print', { doc: 'fixture', caret: 'bold' }, { viaRef: true })
  const all = Array.from({ length: pages }, (_, i) => pageText(pdf, i + 1)).join('\n')
  check('no page errors', errors.length === 0, errors.join('; '))
  check('it calls window.print() once', printCalls === 1, `${printCalls} calls`)
  check('the image is in the PDF, not its alt text', Number(tool('pdfimages', '-list', pdf).split('\n').filter((l) => /^\s*\d+\s+\d+\s+image/.test(l)).length) >= 1 && !all.includes('A gradient'))
  check('no ** or $$ markers', !all.includes('**') && !all.includes('$$'))
}

async function longCase(label, query) {
  console.log(`\n${label}`)
  const { pdf, pages, errors } = await render(label.replace(/\W+/g, '-'), { doc: 'long', ...query })
  const all = Array.from({ length: pages }, (_, i) => pageText(pdf, i + 1)).join('\n')
  check('no page errors', errors.length === 0, errors.join('; '))
  check('the last paragraph is printed', all.includes('PARAGRAPH-END-MARKER'))
  const found = new Set([...all.matchAll(/Paragraph (\d+)\./g)].map((m) => Number(m[1])))
  check('all 300 paragraphs are printed', found.size === 300, `${found.size} found`)
  check(`page count is sensible (${pages})`, pages >= 20 && pages <= 60)
  check('no blank pages', sensible(pdf, pages).length === 0)
}

try {
  await fixtureCase('fixture, live mode, light, caret in bold text', { theme: 'light', caret: 'bold' })
  await fixtureCase('fixture, live mode, dark', { theme: 'dark', caret: 'bold' })
  await fixtureCase('fixture, source mode, light', { mode: 'source', theme: 'light' })
  await fixtureCase('fixture, source mode, dark', { mode: 'source', theme: 'dark' })
  await refPrintCase()
  await longCase('300 paragraphs, live mode', { mode: 'live' })
  await longCase('300 paragraphs, source mode, dark', { mode: 'source', theme: 'dark' })
  await longCase('300 paragraphs, live mode, in a full-height app shell', { mode: 'live', host: 'fixed' })
  await clippedHostCase()
  await fixtureCase('fixture, live mode, in a full-height app shell', { mode: 'live', host: 'fixed', caret: 'bold' })
} finally {
  await browser.close()
  await server.close()
}
console.log(`\n${failures ? `${failures} check(s) failed` : 'all checks passed'}. PDFs and page images: ${out}`)
process.exit(failures ? 1 : 0)
