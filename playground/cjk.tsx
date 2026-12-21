// A bare page for scripts/cjk-check.mjs: the editor on its own, with a fixture and a `lang`.
// ?doc=zh-hans|zh-hant|ja|mixed|english  &lang=<BCP 47 tag, or none>  &mode=live|source  &theme=light|dark
// &width=<px>  puts the editor in a column of that width, to check wrapping.
import { createRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import zhHans from '../test/cjk/zh-hans.md?raw'
import zhHant from '../test/cjk/zh-hant.md?raw'
import ja from '../test/cjk/ja.md?raw'
import mixed from '../test/cjk/mixed.md?raw'
import english from './samples/english.md?raw'
import { InkwellKit, type InkwellKitHandle } from '../src'

const params = new URLSearchParams(location.search)
const docs: Record<string, string> = { 'zh-hans': zhHans, 'zh-hant': zhHant, ja, mixed, english }
const value = params.get('doc') === 'empty' ? '' : docs[params.get('doc') ?? 'english']
const lang = params.get('lang') ?? undefined
const width = params.get('width')
const ref = createRef<InkwellKitHandle>()
const w = window as unknown as Record<string, unknown>
Object.defineProperty(window, '__view', { get: () => ref.current?.view })
w.__changes = [] as string[]

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ height: '100vh', width: width ? Number(width) : undefined }}>
      <InkwellKit
        ref={ref}
        defaultValue={value}
        lang={lang && lang !== 'none' ? lang : undefined}
        mode={params.get('mode') === 'source' ? 'source' : 'live'}
        theme={params.get('theme') === 'dark' ? 'dark' : 'light'}
        toolbar={false}
        onChange={(text) => (w.__changes as string[]).push(text)}
        links={{
          search: (q) => [{ id: 'roadmap', title: 'Roadmap' }, { id: 'plan', title: '项目计划' }].filter((n) => n.title.toLowerCase().includes(q.toLowerCase())),
        }}
      />
    </div>
  </StrictMode>,
)

const ready = () => {
  if (!ref.current?.view) return requestAnimationFrame(ready)
  setTimeout(() => { w.__ready = true }, 500)
}
requestAnimationFrame(ready)
