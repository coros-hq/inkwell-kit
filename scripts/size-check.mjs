// Bundle-size check: `pnpm size`, run after `pnpm build`.
//
// dist/index.js marks every dependency as external, so its own size says nothing about what an app downloads.
// This builds a tiny consumer app (scripts/size-fixture/app) with a normal Vite production build against dist,
// reads the build manifest, and checks each budget in scripts/size-budgets.mjs. Sizes are gzip, as in the README.
//
// Initial load is the entry chunk, everything it imports statically and their CSS. Lazy chunks are the rest.
// "On top of React" is measured against a second build of an app that renders a <div> with react-dom.
import react from '@vitejs/plugin-react'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { build } from 'vite'
import { BUDGETS, FORBIDDEN_IN_REMARK } from './size-budgets.mjs'

const failures = []
const fail = (message) => failures.push(message)
const kB = (n) => `${(n / 1000).toFixed(1)} kB`
const bytes = (n) => `${n.toLocaleString('en-US')} B`

for (const file of ['dist/index.js', 'dist/style.css', 'dist/remark.js']) {
  if (!existsSync(file)) {
    console.error(`size: ${file} is missing. Run \`pnpm build\` first.`)
    process.exit(1)
  }
}

const gzip = (buf) => gzipSync(buf, { level: 9 }).length
const brotli = (buf) => brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length

async function buildFixture(name, out) {
  await build({
    root: resolve('scripts/size-fixture', name),
    configFile: false,
    logLevel: 'error',
    plugins: [react()],
    resolve: {
      alias: [
        { find: 'inkwellkit/style.css', replacement: resolve('dist/style.css') },
        { find: /^inkwellkit$/, replacement: resolve('dist/index.js') },
      ],
    },
    build: { outDir: out, emptyOutDir: true, manifest: true, reportCompressedSize: false, chunkSizeWarningLimit: Infinity },
  })
  const manifest = JSON.parse(readFileSync(join(out, '.vite/manifest.json'), 'utf8'))
  const size = (file) => {
    const buf = readFileSync(join(out, file))
    return { gzip: gzip(buf), brotli: brotli(buf), raw: buf.length }
  }
  return { manifest, size, out }
}

const sum = (list) => list.reduce((a, s) => ({ gzip: a.gzip + s.gzip, brotli: a.brotli + s.brotli, raw: a.raw + s.raw }), { gzip: 0, brotli: 0, raw: 0 })

/** Files loaded before the first paint: the entry, its static imports and their CSS. */
function initialFiles({ manifest }) {
  const keys = new Set()
  const visit = (key) => {
    if (keys.has(key)) return
    keys.add(key)
    for (const next of manifest[key].imports ?? []) visit(next)
  }
  visit(Object.keys(manifest).find((key) => manifest[key].isEntry))
  const files = new Set()
  for (const key of keys) {
    files.add(manifest[key].file)
    for (const css of manifest[key].css ?? []) files.add(css)
  }
  return { keys, files: [...files] }
}

const work = mkdtempSync(join(tmpdir(), 'inkwellkit-size-'))
try {
  const app = await buildFixture('app', join(work, 'app'))
  const baseline = await buildFixture('react-only', join(work, 'react-only'))

  const initial = initialFiles(app)
  const reactOnly = sum(initialFiles(baseline).files.map(baseline.size))
  const appInitial = sum(initial.files.map(app.size))
  const editorInitial = { gzip: appInitial.gzip - reactOnly.gzip, brotli: appInitial.brotli - reactOnly.brotli, raw: appInitial.raw - reactOnly.raw }

  // Lazy chunks: everything the manifest lists that the first load does not fetch.
  const lazy = Object.entries(app.manifest).filter(([key, m]) => !initial.keys.has(key) && !initial.files.includes(m.file))
  const isKatex = (key) => /\/katex\/dist\//.test(key)
  const katexJs = lazy.filter(([key, m]) => isKatex(key) && m.file.endsWith('.js'))
  const katexCss = lazy.filter(([key, m]) => isKatex(key) && m.file.endsWith('.css'))
  const katexFonts = lazy.filter(([key, m]) => isKatex(key) && m.file.endsWith('.woff2'))
  const grammars = lazy.filter(([key]) => !isKatex(key))
  const lazySize = (entries) => sum(entries.map(([, m]) => app.size(m.file)))

  // KaTeX has to stay a separate, lazy chunk. If it moves into the first load, or the lazy chunk disappears, say so.
  const eager = initial.files.filter((file) => /katex/i.test(file) || /KaTeX_/.test(file))
  const eagerSource = [...initial.keys].filter((key) => isKatex(key))
  if (eager.length || eagerSource.length) fail(`KaTeX is in the first load (${[...eager, ...eagerSource].join(', ')}). It must load with the first formula.`)
  if (!katexJs.length || !katexCss.length) fail('KaTeX is no longer a lazy chunk with its own CSS, so its budget cannot be measured. Check the dynamic imports in src/math.ts.')
  const katex = sum([lazySize(katexJs), lazySize(katexCss)])

  const remarkBuffer = readFileSync('dist/remark.js')
  const remark = { gzip: gzip(remarkBuffer), brotli: brotli(remarkBuffer), raw: remarkBuffer.length }

  // dist/remark.js must not import the editor, React, KaTeX or CSS, in any form of import statement.
  const imports = [...remarkBuffer.toString('utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\(\s*)["']([^"']+)["']/g)].map((m) => m[1])
  const bad = imports.filter((specifier) => FORBIDDEN_IN_REMARK.some((rule) => rule.test(specifier)))
  if (bad.length) fail(`dist/remark.js imports ${[...new Set(bad)].map((s) => `"${s}"`).join(', ')}. The remark entry must not depend on React, CodeMirror, KaTeX or the editor CSS.`)

  const checks = [
    ['initialNoMath', 'Initial JS+CSS on top of React, no math', editorInitial.gzip],
    ['katexLazy', 'KaTeX lazy (JS + CSS)', katex.gzip],
    ['remark', 'dist/remark.js', remark.gzip],
  ]
  for (const [id, label, measured] of checks) {
    const limit = BUDGETS[id].limit
    if (measured > limit) {
      fail(`Budget "${label}" is over: measured ${bytes(measured)} gzip, limit ${bytes(limit)} (${bytes(measured - limit)} over). ${BUDGETS[id].hint}`)
    }
  }

  const line = (label, s, note = '') => console.log(`${label.padEnd(46)} ${bytes(s.raw).padStart(11)} ${bytes(s.gzip).padStart(11)} ${bytes(s.brotli).padStart(11)}${note ? '  ' + note : ''}`)
  console.log(`${'Bundle size (Vite production build of a consumer app)'.padEnd(46)} ${'raw'.padStart(11)} ${'gzip'.padStart(11)} ${'brotli'.padStart(11)}`)
  line('React + react-dom alone', reactOnly)
  line('Initial JS+CSS, with React, no math', appInitial)
  line('Initial JS+CSS on top of React  [budget]', editorInitial, `limit ${kB(BUDGETS.initialNoMath.limit)} gzip`)
  line('KaTeX lazy, JS + CSS  [budget]', katex, `limit ${kB(BUDGETS.katexLazy.limit)} gzip`)
  line(`  KaTeX JS`, lazySize(katexJs))
  line(`  KaTeX CSS`, lazySize(katexCss))
  line(`KaTeX fonts, all ${katexFonts.length} woff2 files`, lazySize(katexFonts), 'a formula fetches only the fonts it uses')
  line(`Grammars and helpers (${grammars.length} lazy files)`, lazySize(grammars), 'on demand, not budgeted')
  line('dist/remark.js  [budget]', remark, `limit ${kB(BUDGETS.remark.limit)} gzip`)
} finally {
  rmSync(work, { recursive: true, force: true })
}

if (failures.length) {
  console.error('\nsize check failed:')
  for (const message of failures) console.error(`  - ${message}`)
  console.error('\nSee docs/releasing.md for when raising a budget is acceptable.')
  process.exit(1)
}
console.log('\nsize check passed')
