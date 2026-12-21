// Checks Chinese and Japanese support in Chromium: layout, line breaking, IME composition, cursor
// movement and print. Real IME input cannot be automated, so composition is emulated with the DevTools
// Protocol (Input.imeSetComposition / Input.insertText), which makes Chromium fire genuine
// compositionstart, compositionupdate, beforeinput(insertCompositionText) and compositionend events.
//
//   pnpm cjk-check                  everything
//   pnpm cjk-check layout ime       only those sections: layout, ime, cursor, print
//   pnpm cjk-check --keep dir       also leave screenshots and PDFs in dir, to look at
//
// Needs Chromium for playwright-core (`pnpm exec playwright-core install chromium`) and poppler for the
// print section. Screenshots are only meaningful with CJK fonts installed (macOS and Windows have them;
// on Linux install fonts-noto-cjk). Layout and IME checks do not depend on which font is used.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const args = process.argv.slice(2)
const keepAt = args.includes('--keep') ? args[args.indexOf('--keep') + 1] : null
const sections = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--keep')
const wants = (name) => sections.length === 0 || sections.includes(name)
const out = keepAt ?? mkdtempSync(join(tmpdir(), 'ink-cjk-'))
mkdirSync(out, { recursive: true })

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures++
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${!ok && detail ? ` (${detail})` : ''}`)
}
const note = (text) => console.log(`  info ${text}`)

const server = await createServer({ configFile: 'playground/vite.config.ts', server: { port: 0 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()

async function open(query, { width = 900, height = 900 } = {}) {
  const page = await browser.newPage({ viewport: { width, height } })
  page.errors = []
  page.on('pageerror', (e) => page.errors.push(e.message))
  await page.goto(`${base}cjk.html?${new URLSearchParams(query)}`)
  await page.waitForFunction(() => window.__ready)
  return page
}

// ─── Layout ────────────────────────────────────────────────────────────────────────────────────────

const FIXTURES = [
  { doc: 'zh-hans', lang: 'zh-Hans', stack: 'PingFang SC' },
  { doc: 'zh-hant', lang: 'zh-Hant', stack: 'PingFang TC' },
  { doc: 'ja', lang: 'ja', stack: 'Hiragino Sans' },
  { doc: 'mixed', lang: 'zh-Hans', stack: 'PingFang SC' },
]

/** In the browser: characters that start or end a visual line where Chinese and Japanese typography forbids it. */
function badLineBreaks() {
  const NOT_AT_START = new Set('、。，．：；！？）］｝〕〉》」』】〙〗〟’”‥…ー々ゝゞヽヾぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ,.:;!?)]}'.split(''))
  const NOT_AT_END = new Set('（［｛〔〈《「『【〘〖〝‘“([{'.split(''))
  const problems = []
  const roots = document.querySelectorAll('.cm-line:not(.cm-line-codeblock), .cm-md-table td, .cm-md-table th')
  for (const root of roots) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    const chars = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement.closest('.cm-widgetBuffer, .katex, [aria-hidden="true"], .ink-dt')) continue
      for (let i = 0; i < node.length; i++) {
        const range = document.createRange()
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const rect = range.getClientRects()[0]
        if (rect && rect.width > 0) chars.push({ ch: node.data[i], top: Math.round(rect.top), left: rect.left })
      }
    }
    for (let i = 1; i < chars.length; i++) {
      if (chars[i].top <= chars[i - 1].top + 4 || chars[i].left >= chars[i - 1].left) continue // same line
      if (NOT_AT_START.has(chars[i].ch)) problems.push(`"${chars[i].ch}" starts a line: …${chars.slice(Math.max(0, i - 4), i + 3).map((c) => c.ch).join('')}`)
      if (NOT_AT_END.has(chars[i - 1].ch)) problems.push(`"${chars[i - 1].ch}" ends a line: …${chars.slice(Math.max(0, i - 4), i + 3).map((c) => c.ch).join('')}`)
    }
  }
  return problems
}

/** In the browser: elements whose content is wider than the box that holds it. */
function overflowing() {
  const bad = []
  const page = document.documentElement
  if (page.scrollWidth > page.clientWidth) bad.push(`page scrolls sideways (${page.scrollWidth} > ${page.clientWidth})`)
  for (const el of document.querySelectorAll('.cm-scroller, .cm-md-table-wrap, .ink-dt-scroll, .ink-chart, .cm-line')) {
    if (el.scrollWidth > el.clientWidth + 1) bad.push(`${el.className.split(' ')[0]} ${el.scrollWidth} > ${el.clientWidth}`)
  }
  for (const el of document.querySelectorAll('.cm-md-table td, .cm-md-table th, .ink-chart-data td, .ink-chart-data th')) {
    if (el.scrollWidth > el.clientWidth + 1) bad.push(`cell "${el.textContent.slice(0, 12)}" ${el.scrollWidth} > ${el.clientWidth}`)
  }
  return bad
}

async function layout() {
  console.log('\nLayout: fonts, wrapping, overflow, line-start punctuation')
  for (const { doc, lang, stack } of FIXTURES) {
    for (const width of [900, 360]) {
      const label = `${doc} lang=${lang} width=${width}`
      const page = await open({ doc, lang }, { width, height: 900 })
      await page.evaluate(() => document.querySelector('.ink-chart-toggle')?.click())
      await page.waitForTimeout(300)
      const stackSeen = await page.evaluate(() => getComputedStyle(document.querySelector('.cm-content')).fontFamily)
      const lineBreak = await page.evaluate(() => getComputedStyle(document.querySelector('.cm-content')).lineBreak)
      if (width === 900) {
        check(`${label}: font stack is the ${lang} one`, stackSeen.includes(stack), stackSeen)
        check(`${label}: line-break is strict`, lineBreak === 'strict', lineBreak)
        check(`${label}: lang reaches the content element`, await page.evaluate(() => document.querySelector('.cm-content').getAttribute('lang')) === lang)
      }
      const overflow = await page.evaluate(overflowing)
      check(`${label}: nothing overflows`, overflow.length === 0, overflow.slice(0, 3).join('; '))
      const breaks = await page.evaluate(badLineBreaks)
      check(`${label}: no forbidden line-start or line-end characters`, breaks.length === 0, breaks.slice(0, 3).join('; '))
      check(`${label}: no page errors`, page.errors.length === 0, page.errors[0])
      await page.close()
    }
  }

  // Screenshots, with and without `lang`, for looking at.
  for (const { doc, lang } of FIXTURES.filter((f) => f.doc !== 'mixed').concat([{ doc: 'mixed', lang: 'zh-Hans' }])) {
    for (const variant of [lang, 'none']) {
      const page = await open({ doc, lang: variant })
      const height = await page.evaluate(() => document.querySelector('.cm-content').scrollHeight + 40)
      await page.setViewportSize({ width: 900, height: Math.min(height, 6000) })
      await page.waitForTimeout(300)
      await page.screenshot({ path: join(out, `${doc}-${variant}.png`) })
      await page.close()
    }
  }
  note(`screenshots in ${out}`)

  const nolang = await open({ doc: 'ja', lang: 'none' })
  check('no lang prop: no lang attribute is added to the editor', await nolang.evaluate(() => !document.querySelector('.inkwellkit-root').hasAttribute('lang') && !document.querySelector('.cm-content').hasAttribute('lang')))
  await nolang.close()
}

// ─── IME ───────────────────────────────────────────────────────────────────────────────────────────

/** Puts the document in the editor with the caret where `|` is, and focuses it. */
async function setDoc(page, text, at) {
  const caret = at ?? text.indexOf('|')
  await page.evaluate(([doc, at, keepBars]) => {
    const view = window.__view
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: keepBars ? doc : doc.replace('|', '') }, selection: { anchor: at } })
    view.focus()
    window.__changes.length = 0
  }, [text, caret, at !== undefined])
  await page.waitForTimeout(50)
}
const docText = (page) => page.evaluate(() => window.__view.state.doc.toString())

/** Types the way an IME does: a run of candidate strings, then the chosen text. */
async function compose(page, steps, commit) {
  const cdp = page.cdp ?? (page.cdp = await page.context().newCDPSession(page))
  for (const text of steps) {
    await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
  }
  if (commit !== undefined) await cdp.send('Input.insertText', { text: commit })
}
const popup = (page) => page.evaluate(() => !!document.querySelector('.cm-tooltip-autocomplete'))
const settle = (page) => page.waitForTimeout(250)

async function ime() {
  console.log('\nIME composition (emulated with CDP in Chromium)')
  const page = await open({ doc: 'empty', lang: 'zh-Hans' })
  await page.evaluate(() => {
    window.__ev = []
    for (const t of ['compositionstart', 'compositionend']) document.addEventListener(t, () => window.__ev.push(t), true)
  })

  const cases = [
    ['plain paragraph', '你好|', '你好世界'],
    ['inside bold', '**ab|cd**', '**ab世界cd**'],
    ['inside italic', '*ab|cd*', '*ab世界cd*'],
    ['inside strikethrough', '~~ab|cd~~', '~~ab世界cd~~'],
    ['in a list item', '- 项目|', '- 项目世界'],
    ['in a task item', '- [ ] 任务|', '- [ ] 任务世界'],
    ['in a quote', '> 引用|', '> 引用世界'],
    ['in a heading', '# 标题|', '# 标题世界'],
    ['in a pipe table cell', '| a | b |\n| - | - |\n| 1 |  |', '| a | b |\n| - | - |\n| 1 | 世界 |', 'table'],
    ['right after a hidden mark', '先**粗体**|', '先**粗体**世界'],
    ['right before a hidden mark', '先|**粗体**', '先世界**粗体**'],
    ['on a line with inline math', '$x^2$ 公式|', '$x^2$ 公式世界'],
    ['on a line with a link', '[链接](https://example.com) 后面|', '[链接](https://example.com) 后面世界'],
    ['on a line with a wikilink', '[[项目计划]] 后面|', '[[项目计划]] 后面世界'],
    ['next to full-width punctuation', '「你好」|', '「你好」世界'],
  ]
  for (const [name, start, expected, where] of cases) {
    await setDoc(page, start, where === 'table' ? start.length - 2 : undefined)
    await compose(page, ['s', 'sh', 'shi', 'shi j', 'shi jie', '世界'], '世界')
    await settle(page)
    const text = await docText(page)
    check(`${name}: text is neither lost, doubled nor reordered`, text === expected, JSON.stringify(text))
    const lastChange = await page.evaluate(() => window.__changes.at(-1))
    check(`${name}: onChange reports the same text`, lastChange === expected, JSON.stringify(lastChange))
  }

  // A composition that is cancelled leaves nothing behind.
  await setDoc(page, '你好|')
  await compose(page, ['s', 'sh'], '')
  await settle(page)
  check('cancelled composition leaves the text as it was', (await docText(page)) === '你好')

  // Japanese: kana, then a kanji conversion that replaces it.
  await setDoc(page, '**こんにち|**')
  await compose(page, ['は', 'わ'], '世界')
  await settle(page)
  check('Japanese conversion inside bold', (await docText(page)) === '**こんにち世界**', JSON.stringify(await docText(page)))

  // A composition across a line with a widget must not move the caret off the line.
  await setDoc(page, '$x^2$ 和 $y^2$|\n下一行')
  await compose(page, ['n', 'ni'], '你')
  await settle(page)
  check('math line: caret stays on the line', await page.evaluate(() => window.__view.state.doc.lineAt(window.__view.state.selection.main.head).number) === 1)

  // Enter while composing confirms the candidate: it must not insert a new list item.
  await setDoc(page, '- 项目|')
  await compose(page, ['n', 'ni'])
  await page.evaluate(() => {
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true }))
  })
  await settle(page)
  const afterEnter = await docText(page)
  check('Enter during composition does not continue the list', !afterEnter.includes('\n'), JSON.stringify(afterEnter))
  await compose(page, [], '你')
  await settle(page)

  // Triggers wait until the composition ends.
  console.log('  triggers')
  await setDoc(page, '|')
  await page.keyboard.type('/')
  await settle(page)
  check('slash menu opens for a typed /', await popup(page))
  await compose(page, ['n', 'ni'])
  await settle(page)
  check('slash menu closes when an IME starts composing', !(await popup(page)))
  await compose(page, [], '你好')
  await settle(page)
  check('slash + IME text: no menu, text kept', !(await popup(page)) && (await docText(page)) === '/你好', JSON.stringify(await docText(page)))

  await setDoc(page, '|')
  await page.keyboard.type('/')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('/')
  await compose(page, ['h', 'he', 'hea'])
  await settle(page)
  check('slash menu does not open on composing pinyin ("/hea")', !(await popup(page)))
  await compose(page, [], '')

  await setDoc(page, '提到 @|')
  await compose(page, ['r', 'ro'])
  await settle(page)
  check('@ menu does not open on composing text', !(await popup(page)))
  await compose(page, [], '路线')
  await settle(page)
  check('@ + IME text: text kept', (await docText(page)) === '提到 @路线', JSON.stringify(await docText(page)))

  await setDoc(page, '见 [[|')
  await compose(page, ['r', 'ro'])
  await settle(page)
  check('[[ menu does not open on composing text', !(await popup(page)))
  await compose(page, [], '路线')

  await setDoc(page, '日期 :|')
  await compose(page, ['t', 'to', 'tod', 'toda', 'today'])
  await settle(page)
  check(': abbreviation does not expand or open while composing', !(await popup(page)) && (await docText(page)) === '日期 :today', JSON.stringify(await docText(page)))
  await compose(page, [], 'today') // Enter in a pinyin IME commits the letters as typed
  await settle(page)
  check(': committed letters are not silently replaced', (await docText(page)).startsWith('日期 :today'), JSON.stringify(await docText(page)))

  // Typed (not composed) triggers still work.
  await setDoc(page, '|')
  await page.keyboard.type(':tod')
  await page.keyboard.type('ay')
  await settle(page)
  check('typed :today still expands', /\d{4}-\d{2}-\d{2}/.test(await docText(page)), JSON.stringify(await docText(page)))
  await setDoc(page, '|')
  await page.keyboard.type('@ro')
  await page.waitForTimeout(500)
  check('typed @ro still opens the mention menu', await popup(page))
  await setDoc(page, '|')
  await page.keyboard.type('@项目')
  await page.waitForTimeout(500)
  check('typed @项目 finds a Chinese note title', await popup(page))

  // Full-width triggers are not triggers.
  await setDoc(page, '|')
  await page.keyboard.insertText('／')
  await page.waitForTimeout(400)
  check('full-width ／ does not open the slash menu', !(await popup(page)))
  await setDoc(page, '|')
  await page.keyboard.insertText('＠')
  await page.waitForTimeout(400)
  check('full-width ＠ does not open the mention menu', !(await popup(page)))

  check('no page errors', page.errors.length === 0, page.errors[0])
  await page.close()

  // Data table cell: an <input> inside a widget.
  const dt = await open({ doc: 'zh-hans', lang: 'zh-Hans' })
  const cell = dt.locator('.ink-dt-input:not([type=checkbox])').first()
  await cell.click()
  await compose(dt, ['h', 'hong', 'hong lou'], '红楼')
  await dt.waitForTimeout(100)
  check('data table cell: composition leaves the input focused with the text', (await cell.inputValue()).includes('红楼'), await cell.inputValue())
  await cell.fill('红楼梦')
  await cell.click()
  await compose(dt, ['x', 'xu', 'xu x'], '续集')
  await dt.evaluate(() => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, isComposing: true, bubbles: true, cancelable: true })))
  await dt.waitForTimeout(100)
  check('data table cell: Enter that confirms a candidate does not commit or blur', await dt.evaluate(() => document.activeElement?.classList.contains('ink-dt-input')))
  await cell.press('Enter')
  await dt.waitForTimeout(200)
  const written = await docText(dt)
  check('data table cell: committed once into the document', written.split('续集').length === 2, `${written.split('续集').length - 1} copies`)
  check('data table: no page errors', dt.errors.length === 0, dt.errors[0])
  await dt.close()
}

// ─── Cursor and selection ───────────────────────────────────────────────────────────────────────────

async function cursor() {
  console.log('\nCursor and selection (reported, and checked to stay sane)')
  const page = await open({ doc: 'empty', lang: 'ja' })
  const text = '日本語の文章です。次の文はこちら、そして English words も。'
  const select = () => page.evaluate(() => { const r = window.__view.state.selection.main; return [r.from, r.to] })
  const doc = () => page.evaluate(() => window.__view.state.sliceDoc(window.__view.state.selection.main.from, window.__view.state.selection.main.to))
  const mac = process.platform === 'darwin'
  const word = mac ? 'Alt' : 'Control'

  await setDoc(page, text, 0)
  const stops = []
  for (let i = 0; i < 6; i++) { await page.keyboard.press(`${word}+ArrowRight`); stops.push((await select())[0]) }
  note(`${word}+Right stops at: ${stops.map((p) => `${p}(${text[p - 1] ?? ''}|${text[p] ?? ''})`).join(' ')}`)
  check('word movement advances and stays in the line', stops[0] > 0 && stops.every((p, i) => i === 0 || p >= stops[i - 1]) && stops.at(-1) <= text.length)

  const box = await page.evaluate(() => { const r = window.__view.coordsAtPos(5); return { x: r.left + 2, y: (r.top + r.bottom) / 2 } })
  await setDoc(page, text, 0)
  await page.mouse.dblclick(box.x, box.y)
  note(`double-click on 文 selects "${await doc()}"`)
  check('double-click selects something inside the sentence', (await doc()).length > 0 && !(await doc()).includes('English'))

  await setDoc(page, `${text}\n日本語の文章です。日本語`, 0)
  await page.evaluate(() => window.__view.dispatch({ selection: { anchor: 1 } }))
  await page.keyboard.press(`${mac ? 'Meta' : 'Control'}+d`)
  note(`Mod+D selects "${await doc()}"`)
  check('Mod+D selects a word', (await doc()).length > 0)
  await page.keyboard.press(`${mac ? 'Meta' : 'Control'}+d`)
  const ranges = await page.evaluate(() => window.__view.state.selection.ranges.length)
  note(`a second Mod+D gives ${ranges} selections`)
  check('Mod+D twice adds an occurrence', ranges === 2)
  await page.close()
}

// ─── Print ──────────────────────────────────────────────────────────────────────────────────────────

const tool = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8', maxBuffer: 1 << 28 })

async function print() {
  console.log('\nPrint to PDF (Chromium + poppler)')
  for (const { doc, lang, marks } of [
    { doc: 'zh-hans', lang: 'zh-Hans', marks: ['产品路线图', '价格表', '全角字符在等宽字体里不会对齐', '你好，世界', '红楼梦', '专业版', '学而时习之'] },
    { doc: 'zh-hant', lang: 'zh-Hant', marks: ['產品路線圖', '價格表', '全形字元在等寬字型裡不會對齊', '紅樓夢'] },
    { doc: 'ja', lang: 'ja', marks: ['製品ロードマップ', '料金表', '全角文字は等幅フォントでも揃いません', 'ノルウェイの森', '吾輩は猫である'] },
  ]) {
    const page = await open({ doc, lang })
    await page.evaluate(() => document.querySelector('.ink-chart-toggle')?.click())
    const pdf = join(out, `${doc}.pdf`)
    await page.pdf({ path: pdf, format: 'A4', printBackground: true, margin: { top: '15mm', bottom: '15mm', left: '15mm', right: '15mm' } })
    await page.close()
    const pages = Number(/Pages:\s+(\d+)/.exec(tool('pdfinfo', pdf))[1])
    const text = tool('pdftotext', '-layout', pdf, '-').replace(/\s+/g, '')
    for (const mark of marks) check(`${doc}: "${mark}" is printed`, text.includes(mark.replace(/\s+/g, '')))
    check(`${doc}: no replacement characters`, !text.includes('\uFFFD'))
    // pdftotext puts a wide character's bounding box in its own column, so a fully cut-off line would leave a gap.
    const fonts = tool('pdffonts', pdf)
    note(`${doc}: ${pages} page(s); CJK fonts embedded: ${(fonts.match(/\b(PingFang|Hiragino|YaHei|JhengHei|Yu ?Gothic|Meiryo|Noto|SourceHan|Heiti|STHeiti)\S*/g) ?? []).slice(0, 3).join(', ') || 'none found, check the PDF'}`)
    tool('pdftoppm', '-r', '60', '-png', pdf, join(out, `${doc}-print`))
  }
}

try {
  if (wants('layout')) await layout()
  if (wants('ime')) await ime()
  if (wants('cursor')) await cursor()
  if (wants('print')) await print()
} finally {
  await browser.close()
  await server.close()
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed')
process.exit(failures ? 1 : 0)
