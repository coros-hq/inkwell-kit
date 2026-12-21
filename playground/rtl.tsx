// A bare page for scripts/rtl-check.mjs.
// ?doc=arabic|mixed|english  &dir=auto|ltr|rtl  &parent=rtl (puts dir="rtl" on the wrapper)
// &mode=live|source  &theme=light|dark  &toolbar=floating|top|bottom|left|right
import { createRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import arabic from '../test/rtl/arabic.md?raw'
import mixed from '../test/rtl/mixed.md?raw'
import english from '../test/print/fixture.md?raw'
import { InkwellKit, type InkwellKitHandle, type TextDirection, type ToolbarPosition } from '../src'

const params = new URLSearchParams(location.search)
const docs = { arabic, mixed, english }
const value = docs[(params.get('doc') ?? 'arabic') as keyof typeof docs]
const ref = createRef<InkwellKitHandle>()
Object.defineProperty(window, '__view', { get: () => ref.current?.view })

const dir = params.get('dir') as TextDirection | null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div dir={params.get('parent') === 'rtl' ? 'rtl' : undefined}>
      <InkwellKit
        ref={ref}
        defaultValue={value}
        dir={dir ?? undefined}
        mode={params.get('mode') === 'source' ? 'source' : 'live'}
        theme={params.get('theme') === 'dark' ? 'dark' : 'light'}
        toolbarPosition={(params.get('toolbar') as ToolbarPosition | null) ?? 'top'}
        media={{ upload: async (file) => ({ url: URL.createObjectURL(file) }) }}
      />
    </div>
  </StrictMode>,
)

const ready = () => {
  if (!ref.current?.view) return requestAnimationFrame(ready)
  ;(window as unknown as { __ready: boolean }).__ready = true
}
requestAnimationFrame(ready)
