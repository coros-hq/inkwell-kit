// @vitest-environment jsdom
import { act } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InkwellKit, type EditorComponents } from '../src'

Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const spec = { columns: [{ id: 'a', name: 'A', type: 'text' }], rows: [{ id: 'r', cells: { a: 'x' } }] }
const doc = (json: string) => `intro\n\n\`\`\`table\n${json}\n\`\`\`\n\nend`
const write = vi.fn(async (_items: unknown) => {})

beforeEach(() => {
  write.mockClear()
  vi.stubGlobal('ClipboardItem', class { constructor(readonly items: Record<string, Blob>) {} })
  Object.defineProperty(navigator, 'clipboard', { value: { write }, configurable: true })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('Copy as Markdown button', () => {
  it('copies both formats in one write, then says so, then goes back', async () => {
    vi.useFakeTimers()
    const { container } = render(<InkwellKit defaultValue={doc(JSON.stringify(spec))} />)
    const button = container.querySelector<HTMLButtonElement>('.ink-dt-copy button')!
    expect(button.getAttribute('aria-label')).toBe('Copy as Markdown')
    await act(async () => { fireEvent.click(button) })
    expect(write).toHaveBeenCalledOnce()
    const item = (write.mock.calls[0][0] as { items: Record<string, Blob> }[])[0].items
    expect(Object.keys(item).sort()).toEqual(['text/html', 'text/plain'])
    expect(container.querySelector('.ink-dt-copy')!.textContent).toBe('Copied!')
    await act(async () => { vi.advanceTimersByTime(1600) })
    expect(container.querySelector('.ink-dt-copy')!.textContent).toBe('')
    vi.useRealTimers()
  })

  it('does not say Copied when nothing could be copied', async () => {
    write.mockRejectedValueOnce(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', { value: { write, writeText: () => Promise.reject(new Error('denied')) }, configurable: true })
    const { container } = render(<InkwellKit defaultValue={doc(JSON.stringify(spec))} />)
    await act(async () => { fireEvent.click(container.querySelector('.ink-dt-copy button')!) })
    expect(container.querySelector('.ink-dt-copy')!.textContent).toBe('')
  })

  it('is hidden for a table with no columns, and the error state has none', () => {
    const none = render(<InkwellKit defaultValue={doc('{"columns":[],"rows":[]}')} />)
    expect(none.container.querySelector('.ink-dt-copy')).toBeNull()
    cleanup()
    const bad = render(<InkwellKit defaultValue={doc('{nope')} />)
    expect(bad.container.querySelector('.ink-dt-copy')).toBeNull()
  })

  it('is there in a read-only editor', () => {
    const { container } = render(<InkwellKit readOnly defaultValue={doc(JSON.stringify(spec))} />)
    expect(container.querySelector('.ink-dt-copy button')).not.toBeNull()
  })

  it('takes its text from labels, and its look from the Button slot', async () => {
    const Button: EditorComponents['Button'] = ({ label, children, onClick }) => (
      <button data-own aria-label={label} onClick={onClick}>{children}</button>
    )
    const { container } = render(
      <InkwellKit
        defaultValue={doc(JSON.stringify({ ...spec, columns: [{ ...spec.columns[0], name: '' }] }))}
        components={{ Button }}
        labels={{ dtCopyMarkdown: 'Copier en Markdown', copied: 'Copié', dtUntitledColumn: 'Sans nom' }}
      />,
    )
    const button = container.querySelector<HTMLButtonElement>('.ink-dt-copy button[data-own]')!
    expect(button.getAttribute('aria-label')).toBe('Copier en Markdown')
    await act(async () => { fireEvent.click(button) })
    expect(button.textContent).toBe('Copié')
    const blob = (write.mock.calls[0][0] as { items: Record<string, Blob> }[])[0].items['text/plain']
    expect(await blob.text()).toBe('| Sans nom |\n| --- |\n| x |')
  })
})
