// @vitest-environment jsdom
import { createRef } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InkwellEditor, type InkwellEditorHandle, type InkwellEditorProps } from '../src'
import { linkAt, noteReference } from '../src/links'
import { resolveHostTheme, type HostStyles } from '../src/hostTheme'
import { chartBlock, parseChartSpec, type ChartSpec } from '../src/chartSpec'

afterEach(cleanup)

const type = (handle: InkwellEditorHandle, text: string) => act(() => handle.insert(text))

describe('InkwellEditor', () => {
  it('reports user edits', () => {
    const ref = createRef<InkwellEditorHandle>()
    const onChange = vi.fn()
    render(<InkwellEditor ref={ref} defaultValue="" onChange={onChange} />)
    type(ref.current!, 'hello')
    expect(onChange).toHaveBeenCalledExactlyOnceWith('hello')
  })

  it('does not call onChange when value changes from outside', () => {
    const ref = createRef<InkwellEditorHandle>()
    const onChange = vi.fn()
    const view = render(<InkwellEditor ref={ref} value="one" onChange={onChange} />)
    view.rerender(<InkwellEditor ref={ref} value="two" onChange={onChange} />)
    expect(ref.current!.getValue()).toBe('two')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('ignores a late echo of text the user has typed past', () => {
    const ref = createRef<InkwellEditorHandle>()
    const onChange = vi.fn()
    const view = render(<InkwellEditor ref={ref} value="" onChange={onChange} />)
    type(ref.current!, 'a')
    type(ref.current!, 'b')
    const typed = ref.current!.getValue()
    view.rerender(<InkwellEditor ref={ref} value={onChange.mock.calls[0][0]} onChange={onChange} />)
    expect(ref.current!.getValue()).toBe(typed)
  })

  it('keeps two instances independent', () => {
    const a = createRef<InkwellEditorHandle>()
    const b = createRef<InkwellEditorHandle>()
    const onA = vi.fn()
    const onB = vi.fn()
    render(<><InkwellEditor ref={a} onChange={onA} /><InkwellEditor ref={b} onChange={onB} /></>)
    type(a.current!, 'x')
    expect(onA).toHaveBeenCalledOnce()
    expect(onB).not.toHaveBeenCalled()
    expect(b.current!.getValue()).toBe('')
  })

  it('blocks edits when read only, but still follows value', () => {
    const ref = createRef<InkwellEditorHandle>()
    const view = render(<InkwellEditor ref={ref} value="locked" readOnly />)
    type(ref.current!, 'nope')
    expect(ref.current!.getValue()).toBe('locked')
    view.rerender(<InkwellEditor ref={ref} value="updated" readOnly />)
    expect(ref.current!.getValue()).toBe('updated')
  })

  it('keeps the same editor when theme and mode change', () => {
    const ref = createRef<InkwellEditorHandle>()
    const view = render(<InkwellEditor ref={ref} />)
    const first = ref.current!.view
    view.rerender(<InkwellEditor ref={ref} theme="dark" mode="source" />)
    expect(ref.current!.view).toBe(first)
  })
})

describe('links', () => {
  it('round-trips ids with unusual characters', () => {
    const markdown = noteReference('Plan [v2]', 'folder/plan (1).md')
    expect(linkAt(markdown, 3)).toEqual({ type: 'note', id: 'folder/plan (1).md' })
  })

  it('only treats web and mail addresses as external', () => {
    expect(linkAt('[x](javascript:alert(1))', 2)).toBeNull()
    expect(linkAt('see https://example.com', 8)).toEqual({ type: 'external', url: 'https://example.com' })
  })
})

describe('charts', () => {
  const spec: ChartSpec = { type: 'bar', labels: ['a'], datasets: [{ label: 's', data: [1] }] }
  const doc = `intro\n\n${chartBlock(spec)}\n`

  it('round-trips a spec through its markdown block', () => {
    const json = chartBlock(spec).split('\n').slice(1, -1).join('\n')
    expect(parseChartSpec(json)).toEqual(spec)
  })

  it('writes each list on one line', () => {
    expect(chartBlock({ ...spec, labels: ['a', 'b [x]'] })).toContain('"data": [1]')
    expect(chartBlock({ ...spec, labels: ['a', 'b'] })).toContain('"labels": ["a", "b"],')
  })

  it('rejects values that are not numbers', () => {
    expect(() => parseChartSpec('{"type":"pie","labels":["a"],"datasets":[{"data":["x"]}]}')).toThrow('not a number')
  })

  it('draws a chart block in live mode only', async () => {
    const view = render(<InkwellEditor defaultValue={doc} />)
    await act(async () => {})
    expect(view.container.querySelector('.ink-chart svg')).not.toBeNull()
    view.rerender(<InkwellEditor defaultValue={doc} mode="source" />)
    await act(async () => {})
    expect(view.container.querySelector('.ink-chart')).toBeNull()
  })

  it('saves an edit from the builder back into the same block', async () => {
    const ref = createRef<InkwellEditorHandle>()
    const view = render(<InkwellEditor ref={ref} defaultValue={doc} />)
    await act(async () => {})
    fireEvent.click(view.getByText('Edit'))
    fireEvent.change(view.getByLabelText('Row 1, series 1'), { target: { value: '7' } })
    fireEvent.click(view.getByText('Save'))
    expect(ref.current!.getValue()).toBe(doc.replace(chartBlock(spec), chartBlock({ ...spec, datasets: [{ label: 's', data: [7] }] })))
  })

  it('offers no editing controls when read only', async () => {
    const view = render(<InkwellEditor defaultValue={doc} readOnly />)
    await act(async () => {})
    expect(view.container.querySelector('.ink-chart')).not.toBeNull()
    expect(view.queryByText('Edit')).toBeNull()
  })
})

describe('toolbar', () => {
  const setup = (value: string, props: Partial<InkwellEditorProps> = {}) => {
    const ref = createRef<InkwellEditorHandle>()
    const view = render(<InkwellEditor ref={ref} defaultValue={value} {...props} />)
    const click = (name: string) => fireEvent.click(view.getByLabelText(name))
    const selectAll = () => act(() => ref.current!.view!.dispatch({ selection: { anchor: 0, head: value.length } }))
    return { ref, view, click, selectAll }
  }

  it('switches selected lines between block types and back', () => {
    const { ref, click, selectAll } = setup('one\ntwo')
    selectAll()
    click('Bullet list')
    expect(ref.current!.getValue()).toBe('- one\n- two')
    click('Numbered list')
    expect(ref.current!.getValue()).toBe('1. one\n2. two')
    click('Numbered list')
    expect(ref.current!.getValue()).toBe('one\ntwo')
  })

  it('inserts a block on its own lines', () => {
    const { ref, click } = setup('text')
    click('Insert code block')
    expect(ref.current!.getValue()).toBe('text\n\n```\n\n```\n')
  })

  it('lets the user move it and reports the choice', () => {
    const onMove = vi.fn()
    const { view, click } = setup('', { onToolbarPositionChange: onMove })
    click('Toolbar position')
    fireEvent.click(view.getByText('Dock left'))
    expect(onMove).toHaveBeenCalledExactlyOnceWith('left')
    expect(view.container.querySelector('.inkwell-root')!.getAttribute('data-toolbar')).toBe('left')
  })

  it('is hidden when turned off or read only', () => {
    expect(setup('', { toolbar: false }).view.queryByRole('toolbar')).toBeNull()
    cleanup()
    expect(setup('', { readOnly: true }).view.queryByRole('toolbar')).toBeNull()
  })
})

describe('host theme', () => {
  const dark = ['#000', '#111', 'hsl(0 0% 5%)']
  const host = (variables: Record<string, string> = {}, extra: Partial<HostStyles> = {}): HostStyles => ({
    variable: (name) => variables[name] ?? '',
    isColor: (value) => /^(#|hsl\()/.test(value),
    lightness: (value) => (dark.includes(value) ? 0 : 1),
    background: '#fff',
    foreground: '#000',
    link: '',
    font: 'Georgia',
    ...extra,
  })

  it('takes colors, font and mode from a page with no variables', () => {
    const { mode, vars } = resolveHostTheme(host({}, { background: '#111', foreground: '#eee', link: '#f06' }))
    expect(mode).toBe('dark')
    expect(vars).toMatchObject({ background: '#111', foreground: '#eee', primary: '#f06', font: 'Georgia' })
  })

  it('reads shadcn v3 channels as colors', () => {
    const { vars } = resolveHostTheme(host({ background: '0 0% 100%', foreground: '0 0% 5%', primary: '262 83% 58%' }))
    expect(vars).toMatchObject({ background: 'hsl(0 0% 100%)', primary: 'hsl(262 83% 58%)' })
  })

  it('ignores look-alike variables from other design systems', () => {
    const { vars } = resolveHostTheme(host({ muted: '#555', accent: '#f06' }))
    expect(vars.muted).toContain('color-mix')
    expect(vars.accent).toContain('color-mix')
  })

  it('drops page colors when the opposite mode is forced', () => {
    const { mode, vars } = resolveHostTheme(host(), 'dark')
    expect(mode).toBe('dark')
    expect(vars.background).toBeUndefined()
    expect(vars.font).toBe('Georgia')
  })
})
