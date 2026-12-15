// Clicks "Copy as Markdown" in Chromium and reads the clipboard back.
//
//   pnpm copy-table-check              run the checks
//   pnpm copy-table-check --shots dir  also save screenshots of the button, to look at
//
// Needs Chromium for playwright-core (`pnpm exec playwright-core install chromium`). It drives playground/copy-table.html.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null
if (shots) mkdirSync(shots, { recursive: true })

const EXPECTED_MARKDOWN = [
  '**Reading | list**',
  '',
  '| Title | Pages | Status | Done | Untitled |',
  '| --- | ---: | --- | --- | --- |',
  '| Dune \\| part 1 | 412 | Reading | ☑ | 2026-12-14 |',
  '| Two<br>lines <b> | 1234.5 |  | ☐ |  |',
].join('\n')

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? ` (${detail})` : ''}`)
}

const server = await createServer({ configFile: 'playground/vite.config.ts', server: { port: 0 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()

async function open(query, { clipboard = true, init } = {}) {
  const context = await browser.newContext({
    viewport: { width: 900, height: 700 },
    permissions: clipboard ? ['clipboard-read', 'clipboard-write'] : [],
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  if (init) await page.addInitScript(init)
  await page.goto(`${base}copy-table.html${query}`)
  await page.waitForSelector('.ink-dt')
  return { page, context, errors }
}

const readClipboard = (page) =>
  page.evaluate(async () => {
    const [item] = await navigator.clipboard.read()
    const out = { types: [...item.types] }
    for (const type of item.types) out[type] = await (await item.getType(type)).text()
    return out
  })

/** The table in a pasted fragment, as rows of cell text and the alignment of its second column. */
const tableIn = (page, html) =>
  page.evaluate((markup) => {
    const doc = new DOMParser().parseFromString(markup, 'text/html')
    const text = (cell) => {
      const copy = cell.cloneNode(true)
      copy.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
      return copy.textContent
    }
    const rows = [...doc.querySelectorAll('table tr')].map((tr) => [...tr.children].map(text))
    return {
      tables: doc.querySelectorAll('table').length,
      headCells: doc.querySelectorAll('table thead th').length,
      rows,
      rightAligned: doc.querySelector('table tbody td:nth-child(2)')?.style.textAlign,
      title: doc.querySelector('p strong')?.textContent,
      // The `<b>` in a cell is text, not markup.
      injected: doc.querySelectorAll('table b').length,
    }
  }, html)

const copyButton = (page) => page.locator('.ink-dt-copy button')

async function copyCase(name, query) {
  console.log(`\n${name}`)
  const { page, context, errors } = await open(query)
  const readOnly = query.includes('readonly')
  const doc = await page.evaluate(() => window.__ref.current.getValue())
  const button = copyButton(page)

  check('there is one button, named "Copy as Markdown"', (await button.count()) === 1 && (await button.getAttribute('aria-label')) === 'Copy as Markdown')
  check('it has a tooltip', (await button.getAttribute('title')) === 'Copy as Markdown')
  if (readOnly) check('read-only: no source button, and the table cannot be edited', (await page.locator('.ink-dt-source').count()) === 0 && (await page.locator('.ink-dt input:not([disabled])').count()) === 0)
  else check('it sits next to the source button', (await page.locator('.ink-dt-title .ink-dt-copy + .ink-dt-source').count()) === 1)

  if (shots) {
    await page.locator('.ink-dt').hover()
    await page.locator('.ink-dt-title').screenshot({ path: join(shots, `${name.replace(/\W+/g, '-')}-hover.png`) })
  }

  await button.focus()
  await page.keyboard.press('Enter') // keyboard, not the mouse
  await page.getByText('Copied!').waitFor()
  check('it shows "Copied!" after the click', true)
  if (shots) await page.locator('.ink-dt-title').screenshot({ path: join(shots, `${name.replace(/\W+/g, '-')}-copied.png`) })

  const clip = await readClipboard(page)
  check('both formats were written in one item', clip.types.includes('text/plain') && clip.types.includes('text/html'), clip.types.join())
  check('text/plain is the GFM table', clip['text/plain'] === EXPECTED_MARKDOWN, JSON.stringify(clip['text/plain']))
  const html = await tableIn(page, clip['text/html'])
  check('text/html holds one real table', html.tables === 1 && html.headCells === 5)
  check('its cells are right', JSON.stringify(html.rows) === JSON.stringify([
    ['Title', 'Pages', 'Status', 'Done', 'Untitled'],
    ['Dune | part 1', '412', 'Reading', '☑', '2026-12-14'],
    ['Two\nlines <b>', '1234.5', '', '☐', ''],
  ]), JSON.stringify(html.rows))
  check('numbers are right-aligned, and the title is bold above it', html.rightAligned === 'right' && html.title === 'Reading | list')
  check('markup in a cell stays text', html.injected === 0)

  check('the document did not change', (await page.evaluate(() => window.__ref.current.getValue())) === doc)
  await page.evaluate(() => window.__ref.current.view.focus())
  await page.keyboard.press('ControlOrMeta+z')
  check('undo has nothing to undo, and the document is the same', (await page.evaluate(() => [window.__ref.current.getValue(), window.__ref.current.getState().canUndo])).join() === [doc, false].join())

  await page.getByText('Copied!').waitFor({ state: 'detached', timeout: 3000 })
  check('the label goes back to the icon', (await button.getAttribute('aria-label')) === 'Copy as Markdown')
  check('no page errors', errors.length === 0, errors.join('; '))
  await context.close()
}

async function fallbackCase() {
  console.log('\nno async clipboard (an insecure page): falls back to a textarea and execCommand')
  const { page, context } = await open('', {
    clipboard: false,
    init: () => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined })
      document.addEventListener('copy', () => {
        const area = document.activeElement
        window.__copied = area instanceof HTMLTextAreaElement ? area.value.slice(area.selectionStart, area.selectionEnd) : null
      }, true)
    },
  })
  await copyButton(page).click()
  await page.getByText('Copied!').waitFor()
  check('"Copied!" shows', true)
  check('the markdown was what execCommand copied', (await page.evaluate(() => window.__copied)) === EXPECTED_MARKDOWN)
  check('the hidden textarea is gone', (await page.locator('textarea[style*="fixed"]').count()) === 0)
  await context.close()
}

async function failureCase() {
  console.log('\nclipboard refused everywhere: it must not claim it copied')
  const { page, context } = await open('', {
    clipboard: false,
    init: () => {
      Object.defineProperty(navigator, 'clipboard', { value: { write: () => Promise.reject(new Error('denied')), writeText: () => Promise.reject(new Error('denied')) } })
      document.execCommand = () => false
    },
  })
  await copyButton(page).click()
  await page.waitForTimeout(400)
  check('no "Copied!"', (await page.getByText('Copied!').count()) === 0)
  await context.close()
}

async function hiddenCase(name, table) {
  console.log(`\n${name}`)
  const { page, context } = await open('')
  await page.evaluate((t) => {
    const view = window.__ref.current.view
    const doc = view.state.doc.toString()
    const from = doc.indexOf('```table'), to = doc.indexOf('\n```', from) + 4
    view.dispatch({ changes: { from, to, insert: '```table\n' + t + '\n```' } })
  }, table)
  await page.waitForTimeout(300)
  check('no copy button', (await copyButton(page).count()) === 0)
  await context.close()
}

try {
  await copyCase('editable table', '')
  await copyCase('read-only table', '?readonly=1')
  await copyCase('dark theme', '?theme=dark')
  await fallbackCase()
  await failureCase()
  await hiddenCase('a table with no columns', '{"columns":[],"rows":[]}')
} finally {
  await browser.close()
  await server.close()
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed')
process.exit(failures ? 1 : 0)
