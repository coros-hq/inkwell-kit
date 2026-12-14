// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { runScopeHandlers } from '@codemirror/view'
import { InkwellKit, type InkwellKitHandle } from '../src'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

function setup(defaultValue: string, at = defaultValue.length) {
  const ref = createRef<InkwellKitHandle>()
  render(<InkwellKit ref={ref} defaultValue={defaultValue} mode="source" />)
  const view = ref.current!.view!
  act(() => view.dispatch({ selection: { anchor: at } }))
  const press = (key: string) =>
    act(() => { runScopeHandlers(view, new KeyboardEvent('keydown', { key }), 'editor') })
  return { press, value: () => ref.current!.getValue() }
}

describe('markdown keys', () => {
  it('continues a numbered list on Enter', () => {
    const { press, value } = setup('1. one\n2. two')
    press('Enter')
    expect(value()).toBe('1. one\n2. two\n3. ')
  })

  it('continues a quote on Enter', () => {
    const { press, value } = setup('> hi')
    press('Enter')
    expect(value()).toBe('> hi\n> ')
  })

  it('removes an empty list marker on Backspace', () => {
    const { press, value } = setup('- one\n- ')
    press('Backspace')
    expect(value()).not.toBe('- one\n- ')
  })
})
