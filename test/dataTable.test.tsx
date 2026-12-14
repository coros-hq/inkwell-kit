// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'
import { compareCells, defaultTableSpec, parseTableSpec, serializeTableSpec, tableBlock } from '../src/tableSpec'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const SPEC = {
  title: 'Books',
  columns: [
    { id: 'c1', name: 'Title', type: 'text' },
    { id: 'c2', name: 'Pages', type: 'number' },
    { id: 'c3', name: 'Status', type: 'select', options: [{ id: 'o1', label: 'Reading', color: 'blue' }] },
  ],
  rows: [
    { id: 'r1', cells: { c1: 'Dune', c2: 412, c3: 'o1' } },
    { id: 'r2', cells: { c1: 'Emma', c2: 100 } },
  ],
}
const DOC = `intro\n\n\`\`\`table\n${JSON.stringify(SPEC)}\n\`\`\`\n\nend`

function editor(props: InkwellKitProps) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} {...props} />)
  return { ...view, ref, select: (anchor: number) => act(() => ref.current!.view!.dispatch({ selection: { anchor } })) }
}

describe('data table spec', () => {
  it('round-trips and repairs bad input', () => {
    const parsed = parseTableSpec(serializeTableSpec(SPEC as never))
    expect('spec' in parsed && parsed.spec.rows).toHaveLength(2)
    expect(parseTableSpec('{')).toHaveProperty('error')
    expect(parseTableSpec('{"a":1}')).toHaveProperty('error', 'Missing "columns" array')
    const odd = parseTableSpec('{"columns":[{"id":"a","type":"nope"},{"id":"a"}]}')
    expect('spec' in odd && odd.spec.columns.map((c) => c.type)).toEqual(['text', 'text'])
    expect('spec' in odd && new Set(odd.spec.columns.map((c) => c.id)).size).toBe(2)
  })

  it('sorts with empty cells last in both directions', () => {
    const col = { id: 'n', name: 'n', type: 'number' as const }
    const rows = [3, null, 1]
    const sorted = (dir: 1 | -1) => [...rows].sort((a, b) => compareCells(col, a, b, dir))
    expect(sorted(1)).toEqual([1, 3, null])
    expect(sorted(-1)).toEqual([3, 1, null])
  })

  it('writes a fenced block', () => {
    expect(tableBlock(defaultTableSpec())).toMatch(/^```table\n\{[^]*\}\n```$/)
  })
})

const DATED = `intro\n\n\`\`\`table\n${JSON.stringify({ columns: [{ id: 'd', name: 'Due', type: 'date' }], rows: [{ id: 'r', cells: { d: '2026-12-14' } }] })}\n\`\`\`\n\nend`

describe('date picker', () => {
  it('picks a date from the calendar and writes it back', () => {
    const { container, ref } = editor({ defaultValue: DATED })
    fireEvent.click(container.querySelector('.ink-dt-date')!)
    expect(container.querySelector('.ink-cal-head span')?.textContent).toMatch(/2026/)
    const day = [...container.querySelectorAll<HTMLButtonElement>('.ink-cal-grid button')].find((b) => b.textContent === '20' && !b.dataset.outside)!
    fireEvent.click(day)
    expect(ref.current!.getValue()).toContain('"d":"2026-12-20"')
    expect(container.querySelector('.ink-cal')).toBeNull()
  })

  it('clears the date', () => {
    const { container, ref } = editor({ defaultValue: DATED })
    fireEvent.click(container.querySelector('.ink-dt-date')!)
    fireEvent.click(container.querySelector('.ink-cal-foot button')!)
    expect(ref.current!.getValue()).not.toContain('2026-12-14')
  })

  it('uses a replacement from `components`', () => {
    const { container } = editor({ defaultValue: DATED, components: { DatePicker: ({ value }) => <b data-testid="mine">{value}</b> } })
    expect(container.querySelector('[data-testid="mine"]')?.textContent).toBe('2026-12-14')
  })
})

describe('data table in the editor', () => {
  it('renders the block as a table', () => {
    const { container } = editor({ defaultValue: DOC })
    expect(container.querySelectorAll('.ink-dt tbody tr')).toHaveLength(3) // two rows plus "new row"
    expect(container.querySelector<HTMLInputElement>('input[aria-label="Title"]')!.value).toBe('Dune')
    expect(container.textContent).toContain('Reading')
    expect(container.querySelector('.ink-dt-sum strong')?.textContent).toBe('512')
  })

  it('shows the JSON while the caret is inside', () => {
    const { container, select } = editor({ defaultValue: DOC })
    select(DOC.indexOf('"title"'))
    expect(container.querySelector('.ink-dt')).toBeNull()
  })

  it('writes cell edits back into the document', () => {
    const { container, ref } = editor({ defaultValue: DOC })
    const input = container.querySelector<HTMLInputElement>('input[aria-label="Title"]')!
    fireEvent.change(input, { target: { value: 'Dune Messiah' } })
    fireEvent.blur(input)
    expect(ref.current!.getValue()).toContain('"Dune Messiah"')
    expect(ref.current!.getValue().startsWith('intro\n\n```table\n{')).toBe(true)
  })

  it('adds a row', () => {
    const { container, ref } = editor({ defaultValue: DOC })
    fireEvent.click(container.querySelector('.ink-dt-new')!)
    expect(JSON.parse(ref.current!.getValue().split('```table\n')[1].split('\n```')[0]).rows).toHaveLength(3)
  })

  it('is read-only when the editor is', () => {
    const { container, ref } = editor({ defaultValue: DOC, readOnly: true })
    expect(container.querySelector('.ink-dt-new')).toBeNull()
    expect([...container.querySelectorAll<HTMLInputElement>('.ink-dt input')].every((i) => i.disabled)).toBe(true)
    expect(ref.current!.getValue()).toBe(DOC)
  })

  it('can be turned off', () => {
    const { container } = editor({ defaultValue: DOC, features: { dataTables: false } })
    expect(container.querySelector('.ink-dt')).toBeNull()
  })
})
