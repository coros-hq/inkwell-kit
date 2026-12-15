// @vitest-environment jsdom
import { act, createRef } from 'react'
import { undo } from '@codemirror/commands'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'
import { fitToLine } from '../src/paste/richPaste'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const HTML = '<h1>Title</h1><ul><li>one</li><li><b>two</b></li></ul>'
const MD = '# Title\n\n- one\n- **two**'

function editor(props: InkwellKitProps = {}) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} {...props} />)
  const target = view.container.querySelector('.cm-content')!
  const cm = () => ref.current!.view!
  return {
    ...view,
    value: () => ref.current!.getValue(),
    cm,
    select: (anchor: number, head = anchor) => act(() => cm().dispatch({ selection: { anchor, head } })),
    /** Returns false when the editor took the paste over. */
    paste: (data: { html?: string; text?: string; files?: File[] }) => {
      const types: Record<string, string> = { 'text/html': data.html ?? '', 'text/plain': data.text ?? '' }
      let result = true
      act(() => { result = fireEvent.paste(target, { clipboardData: { files: data.files ?? [], types: Object.keys(types), getData: (t: string) => types[t] ?? '' } }) })
      return result
    },
    key: (init: KeyboardEventInit) => act(() => { fireEvent.keyDown(target, init) }),
  }
}

describe('pasting formatted text', () => {
  it('turns HTML into markdown, with the caret after it', () => {
    const e = editor()
    expect(e.paste({ html: HTML, text: 'Title\none\ntwo' })).toBe(false)
    expect(e.value()).toBe(MD)
    expect(e.cm().state.selection.main.head).toBe(MD.length)
  })

  it('undoes in one step', () => {
    const e = editor({ defaultValue: 'abc' })
    e.select(3)
    e.paste({ html: HTML, text: 'x' })
    expect(e.value()).toBe(`abc\n\n${MD}`)
    act(() => { undo(e.cm()) })
    expect(e.value()).toBe('abc')
  })

  it('leaves plain text to the default paste', () => {
    const e = editor()
    e.paste({ text: 'just *text*' })
    expect(e.value()).toBe('just *text*')
  })

  it('leaves HTML without formatting to the plain text', () => {
    const e = editor()
    e.paste({ html: '<div><div>const a = 1</div><div>b()</div></div>', text: 'const a = 1\nb()' })
    expect(e.value()).toBe('const a = 1\nb()')
  })

  it('pastes plain text inside a code block and inside inline code', () => {
    const e = editor({ defaultValue: '```js\nx\n```\n\nsome `code` here' })
    e.select(7)
    e.paste({ html: HTML, text: 'PLAIN' })
    expect(e.value().startsWith('```js\nxPLAIN\n```')).toBe(true)
    e.select(e.value().indexOf('code') + 2)
    e.paste({ html: HTML, text: 'IN' })
    expect(e.value()).toContain('`coINde`')
  })

  it('keeps the link handler first when a URL is pasted over a selection', () => {
    const e = editor({ defaultValue: 'see docs' })
    e.select(4, 8)
    e.paste({ html: '<a href="https://a.test">https://a.test</a>', text: 'https://a.test' })
    expect(e.value()).toBe('see [docs](https://a.test)')
  })

  it('leaves files to the upload flow', async () => {
    const upload = vi.fn(async (f: File) => ({ url: `/${f.name}` }))
    const e = editor({ media: { upload } })
    expect(e.paste({ files: [new File(['x'], 'a.png')] })).toBe(false)
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    expect(upload).toHaveBeenCalledOnce()
    expect(e.value()).toBe('![a.png](/a.png)\n')
  })

  it('converts text that comes with a picture of it, as Word sends', () => {
    const upload = vi.fn()
    const e = editor({ media: { upload } })
    e.paste({ html: HTML, text: 'Title', files: [new File(['x'], 'image.png')] })
    expect(upload).not.toHaveBeenCalled()
    expect(e.value()).toBe(MD)
  })

  it('pastes plain text for Ctrl+Shift+V', () => {
    const e = editor()
    e.key({ key: 'V', code: 'KeyV', ctrlKey: true, shiftKey: true })
    e.paste({ html: HTML, text: 'PLAIN' })
    expect(e.value()).toBe('PLAIN')
    e.paste({ html: HTML, text: 'x' })
    expect(e.value()).toBe(`PLAIN\n\n${MD}`)
  })

  it('can be turned off', () => {
    const e = editor({ features: { richPaste: false } })
    e.paste({ html: HTML, text: 'PLAIN' })
    expect(e.value()).toBe('PLAIN')
  })

  it('does not paste into a read-only editor', () => {
    const e = editor({ defaultValue: 'a', readOnly: true })
    e.paste({ html: HTML, text: 'PLAIN' })
    expect(e.value()).toBe('a')
  })

  it('starts a block on its own line, and what follows on another', () => {
    const e = editor({ defaultValue: 'before after' })
    e.select(6)
    e.paste({ html: '<h2>Head</h2><p>para</p>', text: 'x' })
    expect(e.value()).toBe('before\n\n## Head\n\npara\n\n after')
    expect(fitToLine('**b**', 'text', 'more')).toBe('**b**')
    expect(fitToLine('# h', '', 'more')).toBe('# h')
  })

  it('escapes dollars, and shows the escape as a plain dollar', () => {
    const e = editor()
    e.paste({ html: '<p>costs $5 and $10</p><p>x</p>', text: 'costs $5 and $10' })
    expect(e.value()).toBe('costs \\$5 and \\$10\n\nx')
    e.select(e.value().length)
    expect(e.container.querySelector('.cm-math')).toBeNull()
    expect(e.container.querySelector('.cm-content')!.textContent).toContain('costs $5 and $10')
  })
})
