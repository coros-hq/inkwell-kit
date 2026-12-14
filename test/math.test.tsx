// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

function editor(props: InkwellKitProps) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} {...props} />)
  const select = (anchor: number) => act(() => ref.current!.view!.dispatch({ selection: { anchor } }))
  return { ...view, select }
}

describe('math', () => {
  it('renders inline, block and fenced math', async () => {
    const { container } = editor({ defaultValue: 'a\n\nx $E=mc^2$ y\n\n$$\\int_0^1 x\\,dx$$\n\n```math\na^2+b^2\n```\n\nend' })
    await waitFor(() => expect(container.querySelectorAll('.cm-math-inline .katex')).toHaveLength(1))
    expect(container.querySelectorAll('.cm-math-block .katex')).toHaveLength(2)
  })

  it('shows the source while the caret is inside', () => {
    const { container, select } = editor({ defaultValue: 'x $E=mc^2$ y' })
    expect(container.querySelector('.cm-math')).not.toBeNull()
    select(5)
    expect(container.querySelector('.cm-math')).toBeNull()
  })

  it('ignores code and prices', () => {
    const { container } = editor({ defaultValue: '`$a$` costs $5 and $6\n\n```js\n$x$\n```' })
    expect(container.querySelector('.cm-math')).toBeNull()
  })

  it('can be turned off', () => {
    const { container } = editor({ defaultValue: '$x$', features: { math: false } })
    expect(container.querySelector('.cm-math')).toBeNull()
  })
})
