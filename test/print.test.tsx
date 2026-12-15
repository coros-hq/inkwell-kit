// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const DOC = '# Title\n\nSome **bold** text\n\n## Next\n\n\nmore\n\n```js\ncode\n\nmore code\n```\n'

function editor(props: InkwellKitProps = {}) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} defaultValue={DOC} {...props} />)
  return { ...view, ref, cm: () => ref.current!.view! }
}

describe('printing', () => {
  it('marks heading lines, and the blank lines after them, so a page break can avoid them', () => {
    const e = editor()
    const marked = Array.from(e.container.querySelectorAll('.cm-line')).map((l) => [l.textContent, l.className.includes('cm-line-heading'), l.className.includes('cm-line-heading-gap')])
    expect(marked.filter(([, heading]) => heading).map(([text]) => text)).toEqual(['# Title', '', 'Next', '', ''])
    expect(marked.filter(([, , gap]) => gap)).toHaveLength(3)
  })

  it('moves the caret off the line it reveals while printing, and puts it back', () => {
    const e = editor()
    const at = DOC.indexOf('bold') + 2
    act(() => e.cm().dispatch({ selection: { anchor: at } }))
    act(() => { window.dispatchEvent(new Event('beforeprint')) })
    const during = e.cm().state.selection.main.head
    expect(e.cm().state.doc.lineAt(during).text).toBe('')
    expect(e.container.textContent).not.toContain('**bold**')
    act(() => { window.dispatchEvent(new Event('afterprint')) })
    expect(e.cm().state.selection.main.head).toBe(at)
  })

  it('does not edit the document or add an undo step', () => {
    const e = editor()
    act(() => e.cm().dispatch({ selection: { anchor: 12 } }))
    act(() => { window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint')) })
    expect(e.ref.current!.getValue()).toBe(DOC)
    expect(e.ref.current!.getState().canUndo).toBe(false)
  })

  it('ref.print() opens the print dialog once', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    const e = editor()
    await act(async () => { await e.ref.current!.print() })
    expect(print).toHaveBeenCalledOnce()
    act(() => { window.dispatchEvent(new Event('afterprint')) })
    print.mockRestore()
  })
})
