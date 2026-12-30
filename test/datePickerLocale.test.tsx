// @vitest-environment jsdom
import { forceParsing } from '@codemirror/language'
import { act, createRef } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const DATED = `intro\n\n\`\`\`table\n${JSON.stringify({ columns: [{ id: 'd', name: 'Due', type: 'date' }], rows: [{ id: 'r', cells: { d: '2026-12-14' } }] })}\n\`\`\`\n\nend`

function editor(props: InkwellKitProps) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} {...props} />)
  act(() => { forceParsing(ref.current!.view!, ref.current!.view!.state.doc.length, 5000) })
  return view
}

function openCalendar(container: HTMLElement) {
  fireEvent.click(container.querySelector('.ink-dt-date')!)
  const grid = container.ownerDocument.querySelector('.ink-cal-grid')!
  return {
    month: container.ownerDocument.querySelector('.ink-cal-head span')!.textContent,
    weekdays: [...grid.querySelectorAll('.ink-cal-weekday')].map((w) => w.textContent),
    dayLabels: [...grid.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')),
    button: container.querySelector('.ink-dt-date span')!.textContent,
  }
}

const d = new Date(2026, 11, 14)

describe('date picker locale', () => {
  it('formats the calendar and the button in the editor lang', () => {
    const { container } = editor({ defaultValue: DATED, lang: 'ja' })
    const cal = openCalendar(container)
    expect(cal.button).toBe(d.toLocaleDateString('ja', { dateStyle: 'medium' }))
    expect(cal.month).toBe(new Date(2026, 11, 1).toLocaleDateString('ja', { month: 'long', year: 'numeric' }))
    expect(cal.dayLabels).toContain(d.toLocaleDateString('ja', { dateStyle: 'full' }))
    expect(cal.month).not.toBe(new Date(2026, 11, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }))
  })

  it('uses the lang inherited from the page when the editor has none', () => {
    document.documentElement.lang = 'de'
    try {
      const { container } = editor({ defaultValue: DATED })
      const cal = openCalendar(container)
      expect(cal.month).toBe(new Date(2026, 11, 1).toLocaleDateString('de', { month: 'long', year: 'numeric' }))
      expect(cal.button).toBe(d.toLocaleDateString('de', { dateStyle: 'medium' }))
      expect(cal.weekdays[0]).toBe(new Date(2026, 11, 7).toLocaleDateString('de', { weekday: 'short' })) // Monday
    } finally {
      document.documentElement.lang = ''
    }
  })

  it('keeps the runtime locale when no lang is set anywhere', () => {
    const { container } = editor({ defaultValue: DATED })
    const cal = openCalendar(container)
    expect(cal.month).toBe(new Date(2026, 11, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }))
    expect(cal.button).toBe(d.toLocaleDateString(undefined, { dateStyle: 'medium' }))
  })
})
