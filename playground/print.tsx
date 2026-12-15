// A bare page for scripts/print-check.mjs: the editor in an ordinary block, with no app around it.
// ?doc=fixture|long  &mode=live|source  &theme=light|dark  &caret=<text to put the caret inside>
// &host=clipped is the same with overflow: hidden on the shell, which no editor CSS can undo.
// &host=fixed puts the editor in a full-height flex column, the way an app shell does.
import { createRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import fixture from '../test/print/fixture.md?raw'
import long from '../test/print/long.md?raw'
import { InkwellKit, type InkwellKitHandle } from '../src'

const params = new URLSearchParams(location.search)
const value = params.get('doc') === 'long' ? long : fixture
const ref = createRef<InkwellKitHandle>()
Object.defineProperty(window, '__view', { get: () => ref.current?.view })
Object.defineProperty(window, '__print', { get: () => () => ref.current!.print() })

function App() {
  const editor = (
    <InkwellKit
      ref={ref}
      defaultValue={value}
      mode={params.get('mode') === 'source' ? 'source' : 'live'}
      theme={params.get('theme') === 'dark' ? 'dark' : 'light'}
      media={{ upload: async (file) => ({ url: URL.createObjectURL(file) }) }}
    />
  )
  if (params.get('host') !== 'fixed' && params.get('host') !== 'clipped') return editor
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: params.get('host') === 'clipped' ? 'hidden' : undefined }}>
      <header>An app header, which is not the document.</header>
      <main style={{ flex: 1, minHeight: 0 }}>{editor}</main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// Put the caret inside the given text and focus, so live mode shows that line as raw markdown.
const caret = params.get('caret')
const ready = () => {
  const view = ref.current?.view
  if (!view) return requestAnimationFrame(ready)
  if (caret) {
    const at = view.state.doc.toString().indexOf(caret)
    if (at < 0) throw new Error(`no "${caret}" in the document`)
    view.dispatch({ selection: { anchor: at + Math.floor(caret.length / 2) } })
    view.focus()
  }
  ;(window as unknown as { __ready: boolean }).__ready = true
}
requestAnimationFrame(ready)
