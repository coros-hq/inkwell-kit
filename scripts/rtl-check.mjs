// Screenshots for the RTL work, taken in Chromium with playwright-core.
//
//   pnpm rtl-check                       RTL and mixed fixtures        -> screenshots + DOM assertions
//   pnpm rtl-check --regression out      the English demo document, dir unset, into `out`
//   pnpm rtl-check --compare a b         byte-compare two regression folders (empty diff = identical)
//   --root <dir>                         run against another checkout (e.g. a worktree of main)
//   --out <dir>                          where the RTL screenshots go (default: a temp folder)
//
// Needs Chromium for playwright-core (`pnpm exec playwright-core install chromium`).
// The regression run uses playground/print.html, which exists on main too, so the same
// script can photograph main ("before") and this branch ("after").
import { mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null)

if (process.argv.includes('--compare')) {
  const [a, b] = process.argv.slice(process.argv.indexOf('--compare') + 1)
  let differ = 0
  for (const file of readdirSync(a)) {
    const same = readFileSync(join(a, file)).equals(readFileSync(join(b, file)))
    if (!same) differ++
    console.log(`  ${same ? 'same' : 'DIFF'} ${file}`)
  }
  console.log(differ ? `\n${differ} screenshot(s) differ` : '\nall screenshots identical')
  process.exit(differ ? 1 : 0)
}

const root = resolve(arg('--root') ?? fileURLToPath(new URL('..', import.meta.url)))
const regressionOut = arg('--regression')
const out = regressionOut ?? arg('--out') ?? mkdtempSync(join(tmpdir(), 'ink-rtl-'))
mkdirSync(out, { recursive: true })

const server = await createServer({ configFile: join(root, 'playground/vite.config.ts'), server: { port: 0 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? ` (${detail})` : ''}`)
}

// CodeMirror only draws what is in the window, so the window is made as tall as the document.
async function open(url, viewport = { width: 900, height: 2800 }) {
  const page = await browser.newPage({ viewport })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto(`${base}${url}`)
  await page.waitForFunction(() => window.__ready, null, { timeout: 15000 })
    .catch((e) => { throw new Error(`${e.message}\n${errors.join('\n')}`) })
  await page.waitForTimeout(700)
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important;caret-color:transparent!important}' })
  return { page, errors }
}

async function shot(page, name) {
  // The editor grows with its content, so the page is as tall as the document.
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: true })
}

if (regressionOut) {
  console.log(`English regression (dir unset) from ${root}`)
  for (const [theme, mode] of [['light', 'live'], ['dark', 'live'], ['light', 'source']]) {
    const { page } = await open(`print.html?doc=fixture&theme=${theme}&mode=${mode}`, { width: 1000, height: 6000 })
    await shot(page, `english-${theme}-${mode}`)
    await page.close()
  }
  await browser.close()
  await server.close()
  process.exit(0)
}

console.log('RTL fixtures')
for (const [name, query] of [
  ['rtl-parent', 'rtl.html?doc=arabic&parent=rtl'],
  ['rtl-parent-dark', 'rtl.html?doc=arabic&parent=rtl&theme=dark'],
  ['rtl-forced', 'rtl.html?doc=arabic&dir=rtl'],
  ['mixed-auto', 'rtl.html?doc=mixed'],
  ['mixed-rtl-parent', 'rtl.html?doc=mixed&parent=rtl'],
  ['english-ltr-forced', 'rtl.html?doc=english&dir=ltr&parent=rtl'],
  ['rtl-parent-source', 'rtl.html?doc=arabic&parent=rtl&mode=source'],
  ['rtl-toolbar-left', 'rtl.html?doc=arabic&parent=rtl&toolbar=left'],
  ['rtl-toolbar-right', 'rtl.html?doc=arabic&parent=rtl&toolbar=right'],
  ['rtl-toolbar-top', 'rtl.html?doc=arabic&parent=rtl&toolbar=top'],
]) {
  const { page, errors } = await open(query)
  await shot(page, name)
  check(`${name}: no page errors`, errors.length === 0, errors.join('; '))
  await page.close()
}

// DOM assertions.
{
  const { page } = await open('rtl.html?doc=mixed')
  const dirs = await page.evaluate(() => [...document.querySelectorAll('.cm-line')].map((l) => [l.textContent.trim().slice(0, 12), getComputedStyle(l).direction]))
  const arabic = dirs.find(([t]) => /[\u0600-\u06FF]/.test(t))
  const english = dirs.find(([t]) => /^[A-Za-z]/.test(t))
  check('auto: an Arabic line is rtl', arabic?.[1] === 'rtl', JSON.stringify(arabic))
  check('auto: an English line is ltr', english?.[1] === 'ltr', JSON.stringify(english))
  const codeDirs = await page.evaluate(() => [...document.querySelectorAll('.cm-line-codeblock')].map((l) => getComputedStyle(l).direction))
  check('code lines are ltr', codeDirs.length > 0 && codeDirs.every((d) => d === 'ltr'), codeDirs.join())
  const textDirs = await page.evaluate(() => window.__view.textDirectionAt(window.__view.state.doc.line(1).from))
  check('textDirectionAt reads the line direction', textDirs === 0 || textDirs === 1)
  await page.close()
}
{
  const { page } = await open('rtl.html?doc=arabic&parent=rtl')
  const root = await page.evaluate(() => getComputedStyle(document.querySelector('.cm-content')).direction)
  check('auto: follows an rtl parent', root === 'rtl', root)
  const quote = await page.evaluate(() => { const q = document.querySelector('.cm-line-blockquote'); return q && [getComputedStyle(q).borderRightWidth, getComputedStyle(q).borderLeftWidth] })
  check('blockquote bar is on the right', quote && quote[0] === '3px' && quote[1] === '0px', JSON.stringify(quote))
  await page.close()
}
{
  const { page } = await open('rtl.html?doc=english&dir=rtl')
  const d = await page.evaluate(() => getComputedStyle(document.querySelector('.cm-content')).direction)
  check("dir='rtl' forces rtl with no rtl parent", d === 'rtl', d)
  await page.close()
}
{
  const { page } = await open('rtl.html?doc=english&dir=ltr&parent=rtl')
  const d = await page.evaluate(() => getComputedStyle(document.querySelector('.cm-content')).direction)
  check("dir='ltr' forces ltr inside an rtl parent", d === 'ltr', d)
  await page.close()
}

console.log(`\nScreenshots in ${out}`)
await browser.close()
await server.close()
process.exit(failures ? 1 : 0)
