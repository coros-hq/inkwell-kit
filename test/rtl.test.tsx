// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it } from 'vitest'
import { InkwellKit, type InkwellKitHandle } from '../src'
import { lineDirectionOf, resolveDir } from '../src/direction'

afterEach(cleanup)

// jsdom has no layout; CodeMirror asks for it while measuring.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList

const wait = (ms = 20) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const doc = '# مرحبا\n\nHello there\n\nمرحبا بك\n\n- [x] مهمة\n\n```js\nconst a = 1\n```\n\n'

async function mount(props: { dir?: 'auto' | 'ltr' | 'rtl' } = {}) {
  const ref = createRef<InkwellKitHandle>()
  const utils = render(<InkwellKit ref={ref} defaultValue={doc} {...props} />)
  await wait()
  const lineDirs = () => [...utils.container.querySelectorAll('.cm-line')].map((l) => l.getAttribute('dir'))
  return { ...utils, ref, root: utils.container.querySelector('.inkwellkit-root')!, lineDirs }
}

describe('lineDirectionOf', () => {
  it('reads the first letter, past markdown marks', () => {
    expect(lineDirectionOf('مرحبا')).toBe('rtl')
    expect(lineDirectionOf('Hello')).toBe('ltr')
    expect(lineDirectionOf('# مرحبا')).toBe('rtl')
    expect(lineDirectionOf('- [x] مهمة')).toBe('rtl')
    expect(lineDirectionOf('> 1. English')).toBe('ltr')
    expect(lineDirectionOf('12 مرحبا')).toBe('rtl')
  })
  it('has no opinion on a line without letters', () => {
    expect(lineDirectionOf('')).toBeNull()
    expect(lineDirectionOf('- [ ] ')).toBeNull()
    expect(lineDirectionOf('2026')).toBeNull()
  })
  it('knows Persian, Urdu and Hebrew letters as right to left', () => {
    expect(lineDirectionOf('پ چ گ')).toBe('rtl')
    expect(lineDirectionOf('ٹ ڈ ے')).toBe('rtl')
    expect(lineDirectionOf('שלום')).toBe('rtl')
  })
})

describe('resolveDir', () => {
  it('keeps the three modes and treats anything else as auto', () => {
    expect(resolveDir('ltr')).toBe('ltr')
    expect(resolveDir('rtl')).toBe('rtl')
    expect(resolveDir('auto')).toBe('auto')
    expect(resolveDir(undefined)).toBe('auto')
    expect(resolveDir('sideways')).toBe('auto')
  })
})

describe('dir prop', () => {
  it('defaults to auto: no dir on the root, a direction on each line', async () => {
    const { root, lineDirs, ref } = await mount()
    expect(root.hasAttribute('dir')).toBe(false)
    expect(ref.current!.view!.state.facet(EditorView.perLineTextDirection)).toBe(true)
    const dirs = lineDirs()
    expect(dirs[0]).toBe('rtl') // heading
    expect(dirs[2]).toBe('ltr') // English
    expect(dirs[4]).toBe('rtl') // Arabic
    expect(dirs[6]).toBe('rtl') // task
    expect(dirs.slice(8)).toContain('ltr') // code
  })

  it('auto keeps code left to right', async () => {
    const { container } = await mount()
    const code = [...container.querySelectorAll('.cm-line')].filter((l) => l.textContent?.includes('const a'))
    expect(code.length).toBeGreaterThan(0)
    expect(code.every((l) => l.getAttribute('dir') === 'ltr')).toBe(true)
  })

  it("'rtl' and 'ltr' force one direction for the whole editor", async () => {
    for (const dir of ['rtl', 'ltr'] as const) {
      const { root, ref, lineDirs, unmount } = await mount({ dir })
      expect(root.getAttribute('dir')).toBe(dir)
      expect(ref.current!.view!.state.facet(EditorView.perLineTextDirection)).toBe(false)
      // Only code is pinned; no line takes its own direction from its text.
      expect(lineDirs().filter((d) => d === 'rtl')).toHaveLength(0)
      unmount()
    }
  })

  it('can change at runtime', async () => {
    const ref = createRef<InkwellKitHandle>()
    const { rerender, container } = render(<InkwellKit ref={ref} defaultValue={doc} />)
    await wait()
    const root = container.querySelector('.inkwellkit-root')!
    expect(root.hasAttribute('dir')).toBe(false)
    rerender(<InkwellKit ref={ref} defaultValue={doc} dir="rtl" />)
    await wait()
    expect(root.getAttribute('dir')).toBe('rtl')
    expect(ref.current!.view!.state.facet(EditorView.perLineTextDirection)).toBe(false)
    rerender(<InkwellKit ref={ref} defaultValue={doc} dir="auto" />)
    await wait()
    expect(root.hasAttribute('dir')).toBe(false)
    expect(ref.current!.view!.state.facet(EditorView.perLineTextDirection)).toBe(true)
  })

  it('follows a line when its first letter changes', async () => {
    const { ref, lineDirs } = await mount()
    const view = ref.current!.view!
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: 'hello' } })
    await wait()
    expect(lineDirs()[0]).toBe('ltr')
    view.dispatch({ changes: { from: 0, to: 5, insert: 'مرحبا' } })
    await wait()
    expect(lineDirs()[0]).toBe('rtl')
  })

  it('an English document gets no isolate marks', async () => {
    const ref = createRef<InkwellKitHandle>()
    const { container } = render(<InkwellKit ref={ref} defaultValue={'See https://example.com and `code` in notes.md\n'} />)
    await wait()
    expect(container.querySelector('.cm-ltr-isolate')).toBeNull()
  })

  it('isolates URLs, inline code, math and file names inside Arabic text', async () => {
    const ref = createRef<InkwellKitHandle>()
    const { container } = render(<InkwellKit ref={ref} mode="source" defaultValue={'مرحبا https://example.com و `code` و $x^2$ و notes.md\n'} />)
    await wait()
    const isolated = [...container.querySelectorAll('.cm-ltr-isolate')].map((e) => e.textContent)
    expect(isolated).toEqual(['https://example.com', '`code`', '$x^2$', 'notes.md'])
  })
})
