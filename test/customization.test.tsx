// @vitest-environment jsdom
import { act, createContext, createRef, useContext } from 'react'
import { cleanup, fireEvent, render, within } from '@testing-library/react'
import { startCompletion } from '@codemirror/autocomplete'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InkwellKit, useEditorState, type EditorComponents, type InkwellKitHandle } from '../src'
import { chartBlock } from '../src/chartSpec'

afterEach(cleanup)

// jsdom has no layout; CodeMirror asks for it while measuring.
Range.prototype.getClientRects = () => [] as unknown as DOMRectList

const wait = (ms = 20) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const chart = chartBlock({ type: 'bar', labels: ['a'], datasets: [{ data: [1] }] })
const doc = `first\n\n- [ ] task\n\n\`\`\`js\nlet a\n\`\`\`\n\n${chart}\n`

/** Stands in for an app's theme or i18n provider. */
const App = createContext('lost')
const Mine = ({ slot }: { slot: string }) => <i data-slot={slot} data-app={useContext(App)} />

describe('components', () => {
  it('draws every slot with the app component, inside the app context', async () => {
    const components: Partial<EditorComponents> = {
      Button: ({ label, onClick }) => <button data-app={useContext(App)} aria-label={label} onClick={onClick} />,
      Separator: () => <Mine slot="separator" />,
      Menu: ({ children }) => <div><Mine slot="menu" />{children}</div>,
      MenuItem: () => <Mine slot="menuitem" />,
      Checkbox: () => <Mine slot="checkbox" />,
      CodeBlockActions: ({ language, getCode }) => <i data-app={useContext(App)} data-code={`${language}:${getCode()}`} />,
      Chart: ({ spec }) => <i data-slot="chart" data-app={useContext(App)} data-type={spec?.type} />,
    }
    const { container } = render(<App.Provider value="mine"><InkwellKit defaultValue={doc} components={components} /></App.Provider>)
    await wait()
    for (const slot of ['separator', 'menu', 'menuitem', 'checkbox', 'chart']) {
      expect(container.querySelector(`[data-slot="${slot}"]`)?.getAttribute('data-app'), slot).toBe('mine')
    }
    expect(container.querySelector('[data-code]')?.getAttribute('data-code')).toBe('js:let a')
    expect(container.querySelector('[aria-label="Bold"]')?.getAttribute('data-app')).toBe('mine')
    expect(container.querySelector('.cm-task-checkbox, .cm-code-copy, .ink-tool')).toBeNull()
  })

  it('ticks a task through a custom checkbox', async () => {
    const ref = createRef<InkwellKitHandle>()
    const view = render(
      <InkwellKit ref={ref} defaultValue="- [ ] task" components={{ Checkbox: ({ checked, onChange }) => <button onClick={onChange}>{checked ? 'on' : 'off'}</button> }} />,
    )
    await wait()
    fireEvent.click(view.getByText('off'))
    await wait()
    expect(ref.current!.getValue()).toBe('- [x] task')
    expect(view.getByText('on')).toBeTruthy()
  })

  it('builds a chart in a custom dialog', async () => {
    const ref = createRef<InkwellKitHandle>()
    const view = render(
      <InkwellKit
        ref={ref}
        components={{
          Dialog: ({ children, footer }) => <section>{children}{footer}</section>,
          Input: ({ label, value, onChange }) => <input data-mine aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />,
          SegmentedControl: ({ onChange }) => <button onClick={() => onChange('pie')}>pie please</button>,
        }}
      />,
    )
    act(() => ref.current!.run('chart'))
    expect(view.container.querySelectorAll('input[data-mine]').length).toBeGreaterThan(3)
    fireEvent.click(view.getByText('pie please'))
    fireEvent.change(view.getByLabelText('Title'), { target: { value: 'Mine' } })
    fireEvent.click(view.getByText('Insert'))
    await wait()
    expect(ref.current!.getValue()).toContain('"type": "pie"')
    expect(ref.current!.getValue()).toContain('"title": "Mine"')
  })

  it('shows suggestions in a custom slash menu', async () => {
    const ref = createRef<InkwellKitHandle>()
    const view = render(
      <InkwellKit
        ref={ref}
        components={{ SlashMenu: ({ items, onSelect }) => <ul data-mine>{items.map((item, i) => <li key={i} onClick={() => onSelect(i)}>{item.label}</li>)}</ul> }}
      />,
    )
    act(() => {
      ref.current!.view!.dispatch({ changes: { from: 0, insert: '/head' }, selection: { anchor: 5 } })
      startCompletion(ref.current!.view!)
    })
    await wait(250)
    fireEvent.click(within(view.container.querySelector<HTMLElement>('[data-mine]')!).getByText('Heading 2'))
    await wait()
    expect(ref.current!.getValue()).toBe('## ')
    expect(view.container.querySelector('[data-mine]')).toBeNull()
  })
})

describe('headless', () => {
  it('takes a list of built-in and custom buttons', () => {
    const onClick = vi.fn()
    const view = render(<InkwellKit toolbar={['italic', '|', { label: 'Mine', icon: 'm', onClick }]} />)
    expect([...view.getByRole('toolbar').querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Italic', 'Mine'])
    fireEvent.click(view.getByLabelText('Mine'))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('lets a rendered toolbar edit the document and see the state', async () => {
    const ref = createRef<InkwellKitHandle>()
    const view = render(
      <InkwellKit
        ref={ref}
        defaultValue="title"
        toolbar={({ run, state }) => <button onClick={() => run('heading1')}>{state.active.heading1 ? 'on' : 'off'}</button>}
      />,
    )
    fireEvent.click(view.getByText('off'))
    await wait()
    expect(ref.current!.getValue()).toBe('# title')
    expect(view.getByText('on')).toBeTruthy()
  })

  it('drives controls placed outside the editor', async () => {
    const ref = createRef<InkwellKitHandle>()
    function Page() {
      const state = useEditorState(ref)
      return (
        <>
          <button disabled={!state.canUndo} onClick={() => ref.current!.run('undo')}>undo</button>
          <InkwellKit ref={ref} toolbar={false} />
        </>
      )
    }
    const view = render(<Page />)
    const undo = view.getByText('undo') as HTMLButtonElement
    expect(undo.disabled).toBe(true)
    act(() => ref.current!.insert('x'))
    expect(undo.disabled).toBe(false)
    fireEvent.click(undo)
    expect(ref.current!.getValue()).toBe('')
  })
})

describe('features and labels', () => {
  it('leaves switched-off syntax as plain markdown and updates live', async () => {
    const value = `x\n\n> [!NOTE]\n> hi\n\n[[Page]]\n\n==mark==\n\n| a |\n| - |\n| 1 |\n\n${chart}\n`
    const rich = '.cm-line-alert, .cm-wikilink, .cm-highlight-mark, .cm-md-table, .cm-chart-block'
    const off = { charts: false, tables: false, alerts: false, highlights: false, wikilinks: false }
    const view = render(<InkwellKit value={value} features={off} />)
    await wait()
    expect(view.container.querySelector(rich)).toBeNull()
    expect(view.queryByLabelText('Insert chart')).toBeNull()
    expect(view.queryByLabelText('Highlight')).toBeNull()
    view.rerender(<InkwellKit value={value} />)
    await wait()
    for (const selector of rich.split(', ')) expect(view.container.querySelector(selector), selector).not.toBeNull()
  })

  it('uses replaced labels in the toolbar and the document', async () => {
    const view = render(<InkwellKit defaultValue={'x\n\n> [!NOTE]\n> hi\n\n```\na\n```'} labels={{ bold: 'Gras', copy: 'Copier', noteAlert: 'Remarque' }} />)
    await wait()
    expect(view.getByLabelText('Gras')).toBeTruthy()
    expect(view.getByText('Copier')).toBeTruthy()
    expect(view.getByText('Remarque')).toBeTruthy()
  })
})
