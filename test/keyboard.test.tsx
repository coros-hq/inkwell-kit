// @vitest-environment jsdom
import { forceParsing } from '@codemirror/language'
import { act, createRef } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const spec = {
  columns: [
    { id: 's', name: 'State', type: 'select', options: [{ id: 'o', label: 'Open', color: 'blue' }] },
    { id: 'd', name: 'Due', type: 'date' },
  ],
  rows: [{ id: 'r', cells: { d: '2026-01-31' } }],
}
const DOC = `intro\n\n\`\`\`table\n${JSON.stringify(spec)}\n\`\`\`\n\nend`

function editor(props: InkwellKitProps = {}) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} lang="en-US" defaultValue={DOC} {...props} />)
  act(() => { forceParsing(ref.current!.view!, ref.current!.view!.state.doc.length, 5000) })
  return { ...view, handle: ref }
}

const active = () => document.activeElement as HTMLElement
const name = () => active().getAttribute('aria-label') ?? active().textContent
/** jsdom does not turn keys into clicks or move focus on Tab; this is only the keydown. */
const press = (key: string, init: KeyboardEventInit = {}) => fireEvent.keyDown(active(), { key, ...init })
const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!

function trigger(label: string) {
  const button = $<HTMLButtonElement>(`.ink-toolbar [aria-label="${label}"]`)
  button.focus()
  return button
}

describe('toolbar menus', () => {
  it('announces the menu and focuses the current choice', () => {
    editor({ defaultToolbarPosition: 'top' })
    const button = trigger('Toolbar position')
    expect(button.getAttribute('aria-haspopup')).toBe('menu')
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect($('[role="menu"]').getAttribute('aria-label')).toBe('Toolbar position')
    expect(document.querySelectorAll('[role="menuitemradio"]')).toHaveLength(5)
    expect(active().getAttribute('aria-checked')).toBe('true')
    expect(name()).toBe('Dock top')
  })

  it('leaves focus alone when a mouse opens it', () => {
    editor()
    const button = trigger('Toolbar position')
    fireEvent.click(button, { detail: 1 })
    expect(active()).toBe(button)
  })

  it('moves with arrows, Home, End and type-ahead without moving the toolbar', () => {
    editor({ defaultToolbarPosition: 'top' })
    trigger('Toolbar position')
    press('ArrowDown')
    expect(name()).toBe('Dock top')
    press('ArrowDown')
    expect(name()).toBe('Dock bottom')
    press('ArrowRight')
    expect(name()).toBe('Dock left')
    press('ArrowUp')
    expect(name()).toBe('Dock bottom')
    press('End')
    expect(name()).toBe('Dock right')
    press('ArrowDown')
    expect(name()).toBe('Floating')
    press('ArrowUp')
    press('Home')
    expect(name()).toBe('Floating')
    for (const key of 'dock b') press(key)
    expect(name()).toBe('Dock bottom')
  })

  it('opens on the last item with ArrowUp', () => {
    editor({ defaultToolbarPosition: 'top' })
    trigger('Highlight')
    press('ArrowUp')
    expect(name()).toBe('Remove highlight')
    expect(active().getAttribute('role')).toBe('menuitem')
  })

  it('opens toward its side from a vertical toolbar', () => {
    editor({ defaultToolbarPosition: 'left' })
    trigger('Highlight')
    press('ArrowRight')
    expect(name()).toBe('gray')
  })

  it.each(['Escape', 'Tab'])('closes on %s and returns to the button', (key) => {
    editor({ defaultToolbarPosition: 'top' })
    const button = trigger('Highlight')
    fireEvent.click(button)
    press(key)
    expect($('[role="menu"]')).toBeNull()
    expect(active()).toBe(button)
  })
})

describe('data table menus', () => {
  it('gives the column menu roles and arrow keys, and Escape returns without renaming', () => {
    const { handle } = editor()
    const header = $<HTMLButtonElement>('.ink-dt-header-button')
    header.focus()
    fireEvent.click(header)
    expect($('[role="dialog"]').getAttribute('aria-label')).toBe('State')
    const input = active() as HTMLInputElement
    expect(input.value).toBe('State')
    press('ArrowDown')
    expect(active().getAttribute('role')).toBe('menuitemradio')
    expect(name()).toBe('Text')
    press('End')
    expect(name()).toBe('Delete column')
    input.focus()
    fireEvent.change(input, { target: { value: 'Changed' } })
    press('Escape')
    expect($('[role="dialog"]')).toBeNull()
    expect(active()).toBe(header)
    expect(handle.current!.view!.state.doc.toString()).not.toContain('Changed')
  })

  it('focuses the current color in an option menu', () => {
    editor()
    fireEvent.click($('.ink-dt-cell-button'))
    const dot = $<HTMLButtonElement>('.ink-dt-dot-button')
    dot.focus()
    fireEvent.click(dot)
    expect(active().getAttribute('aria-checked')).toBe('true')
    expect(active().getAttribute('title')).toBe('blue')
    press('ArrowDown')
    expect(active().getAttribute('title')).not.toBe('blue')
  })
})

describe('calendar', () => {
  const open = () => {
    const button = $<HTMLButtonElement>('.ink-dt-date')
    button.focus()
    fireEvent.click(button)
    return button
  }
  const day = (y: number, m: number, d: number) => new Date(y, m - 1, d).toLocaleDateString('en-US', { dateStyle: 'full' })

  it('is a grid of rows and cells with one day in the tab order', () => {
    editor()
    open()
    expect(document.querySelectorAll('[role="grid"] [role="row"]')).toHaveLength(7)
    expect(document.querySelectorAll('[role="columnheader"]')).toHaveLength(7)
    expect(document.querySelectorAll('[role="gridcell"]')).toHaveLength(42)
    expect(document.querySelectorAll('[role="grid"] button[tabindex="0"]')).toHaveLength(1)
    expect(name()).toBe(day(2026, 1, 31))
    expect(active().closest('[role="gridcell"]')!.getAttribute('aria-selected')).toBe('true')
  })

  it('moves by day, week and month, keeping the day within the month', () => {
    editor()
    open()
    press('ArrowRight')
    expect(name()).toBe(day(2026, 2, 1))
    press('ArrowLeft')
    press('ArrowUp')
    expect(name()).toBe(day(2026, 1, 24))
    press('ArrowDown')
    press('PageDown')
    expect(name()).toBe(day(2026, 2, 28))
    press('PageUp', { shiftKey: true })
    expect(name()).toBe(day(2025, 2, 28))
    press('Home')
    expect(name()).toBe(day(2025, 2, 23)) // Sunday
    press('End')
    expect(name()).toBe(day(2025, 3, 1))
  })

  it('returns to the date button on Escape', () => {
    editor()
    const button = open()
    press('Escape')
    expect($('.ink-cal')).toBeNull()
    expect(active()).toBe(button)
  })
})
