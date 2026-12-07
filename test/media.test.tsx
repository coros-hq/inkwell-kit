// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { InkwellKit, type InkwellKitHandle, type InkwellKitProps } from '../src'
import { isSafeUrl, linkUrl, mediaKind, mediaMarkdown } from '../src/media'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

const wait = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)))
const file = (name: string) => new File(['x'], name)

function editor(props: InkwellKitProps = {}) {
  const ref = createRef<InkwellKitHandle>()
  const view = render(<InkwellKit ref={ref} {...props} />)
  const target = view.container.querySelector('.cm-content')!
  const select = (anchor: number, head = anchor) => act(() => ref.current!.view!.dispatch({ selection: { anchor, head } }))
  return {
    ...view,
    ref,
    select,
    value: () => ref.current!.getValue(),
    paste: (files: File[], text = '') => act(async () => { fireEvent.paste(target, { clipboardData: { files, types: ['Files'], getData: () => text } }) }),
    drop: (files: File[]) => act(async () => { fireEvent.drop(target, { dataTransfer: { files, types: ['Files'] } }) }),
  }
}

/** An upload that finishes when the test says so. */
function manualUpload() {
  const waiting = new Map<string, { resolve: () => void; reject: () => void }>()
  const upload = vi.fn((f: File) => new Promise<{ url: string }>((resolve, reject) => {
    waiting.set(f.name, { resolve: () => resolve({ url: `https://cdn.test/${f.name}` }), reject: () => reject(new Error('no')) })
  }))
  const finish = async (name: string, ok = true) => {
    await act(async () => { waiting.get(name)![ok ? 'resolve' : 'reject']() })
    await wait()
  }
  return { upload, finish }
}

describe('addresses', () => {
  it('tells media apart by extension, then name', () => {
    expect(mediaKind('/a.PNG?x=1')).toBe('image')
    expect(mediaKind('https://x.test/clip.mp4')).toBe('video')
    expect(mediaKind('/a.mp3#t=2')).toBe('audio')
    expect(mediaKind('https://x.test/id123', 'report.pdf')).toBe('file')
    expect(mediaKind('https://images.test/photo-123')).toBe('image')
  })

  it('refuses addresses that can run code', () => {
    for (const url of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd']) {
      expect(isSafeUrl(url), url).toBe(false)
    }
    for (const url of ['https://a.test/x.png', 'blob:https://a.test/1', 'data:image/png;base64,AA', '/a.png', 'a.png']) {
      expect(isSafeUrl(url), url).toBe(true)
    }
    expect(linkUrl('javascript:alert(1)')).toBeNull()
  })

  it('writes addresses and names that stay inside the markdown', () => {
    expect(mediaMarkdown('a [1].png', '/my files/a(1).png')).toBe('![a  1 .png](/my%20files/a%281%29.png)')
    expect(linkUrl('example.com/a')).toBe('https://example.com/a')
    expect(linkUrl('me@example.com')).toBe('mailto:me@example.com')
  })
})

describe('previews', () => {
  const doc = 'x\n\n![pic](/a.png)\n\n![clip](/b.mp4)\n\n![song](/c.mp3)\n\n![spec.pdf](/d.pdf)\n'

  it('draws images, video, audio and files, and shows source at the caret', async () => {
    const e = editor({ defaultValue: doc })
    await wait()
    expect(e.container.querySelector('.ink-media img[src="/a.png"]')).not.toBeNull()
    expect(e.container.querySelector('video[src="/b.mp4"]')).not.toBeNull()
    expect(e.container.querySelector('audio[src="/c.mp3"]')).not.toBeNull()
    expect(e.container.querySelector('.ink-file a')?.getAttribute('href')).toBe('/d.pdf')
    e.select(5)
    await wait()
    expect(e.container.querySelector('.ink-media img')).toBeNull()
    expect(e.container.querySelector('.cm-content')!.textContent).toContain('![pic](/a.png)')
  })

  it('leaves unsafe addresses as text and can be turned off', async () => {
    const unsafe = editor({ defaultValue: 'x\n\n![a.pdf](javascript:alert(1))' })
    const off = editor({ defaultValue: doc, features: { media: false } })
    await wait()
    expect(unsafe.container.querySelector('.cm-media')).toBeNull()
    expect(off.container.querySelector('.cm-media')).toBeNull()
  })

  it('loads what the app resolves, but never a script', async () => {
    const resolveUrl = vi.fn(async (url: string) => (url === 'att:1' ? 'asset://local/1' : 'javascript:alert(1)'))
    const e = editor({ defaultValue: 'x\n\n![a.png](att:1)\n\n![b.pdf](att:2)', media: { resolveUrl } })
    await wait()
    expect(e.container.querySelector('.ink-media img')?.getAttribute('src')).toBe('asset://local/1')
    expect(e.container.querySelector('.ink-file')).toBeNull()
  })
})

describe('uploads', () => {
  it('hides its buttons until there is an upload handler', () => {
    expect(editor().queryByLabelText('Add image')).toBeNull()
    cleanup()
    expect(editor({ media: { upload: async () => ({ url: '/a' }) } }).queryByLabelText('Add image')).not.toBeNull()
  })

  it('keeps the placeholder out of the text and follows later edits', async () => {
    const { upload, finish } = manualUpload()
    const e = editor({ defaultValue: 'end', media: { upload } })
    e.select(3)
    await e.paste([file('a.png')])
    await wait()
    expect(e.value()).toBe('end')
    expect(e.getByRole('status').textContent).toContain('a.png')
    act(() => e.ref.current!.view!.dispatch({ changes: { from: 0, insert: 'typed before\n' } }))
    await finish('a.png')
    expect(e.value()).toBe('typed before\nend![a.png](https://cdn.test/a.png)\n')
    expect(e.queryByRole('status')).toBeNull()
  })

  it('shows progress once the app reports it, weighted by file size', async () => {
    const report = new Map<string, (fraction: number) => void>()
    const done = new Map<string, () => void>()
    const upload = (f: File, onProgress: (fraction: number) => void) => new Promise<{ url: string }>((resolve) => {
      report.set(f.name, onProgress)
      done.set(f.name, () => resolve({ url: `/${f.name}` }))
    })
    const e = editor({ media: { upload } })
    await e.paste([new File(['x'.repeat(300)], 'big.mp4'), new File(['x'.repeat(100)], 'small.png')])
    await wait()
    expect(e.queryByRole('progressbar')).toBeNull()
    const percent = () => e.getByRole('progressbar').getAttribute('aria-valuenow')
    act(() => report.get('big.mp4')!(0.5))
    expect(percent()).toBe('37')
    await act(async () => done.get('small.png')!())
    expect(percent()).toBe('62')
    act(() => report.get('big.mp4')!(7))
    expect(percent()).toBe('100')
    await act(async () => done.get('big.mp4')!())
    await wait()
    expect(e.queryByRole('progressbar')).toBeNull()
    expect(e.value()).toBe('![big.mp4](/big.mp4)\n![small.png](/small.png)\n')
  })

  it('keeps the order of several dropped files and skips failures', async () => {
    const { upload, finish } = manualUpload()
    const onError = vi.fn()
    const e = editor({ media: { upload, onError } })
    await e.drop([file('1.png'), file('2.png'), file('3.png')])
    await finish('3.png')
    await finish('2.png', false)
    await finish('1.png')
    expect(e.value()).toBe('![1.png](https://cdn.test/1.png)\n![3.png](https://cdn.test/3.png)\n')
    expect(onError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), expect.objectContaining({ name: '2.png' }))
  })

  it('does not put a file into a document that replaced the first one', async () => {
    const { upload, finish } = manualUpload()
    const onError = vi.fn()
    const ref = createRef<InkwellKitHandle>()
    const media = { upload, onError }
    const view = render(<InkwellKit ref={ref} value="first note" media={media} />)
    act(() => ref.current!.view!.dispatch({ selection: { anchor: 5 } }))
    await act(async () => { fireEvent.paste(view.container.querySelector('.cm-content')!, { clipboardData: { files: [file('a.png')], getData: () => '' } }) })
    view.rerender(<InkwellKit ref={ref} value="something else" media={media} />)
    await finish('a.png')
    expect(ref.current!.getValue()).toBe('something else')
    expect(onError).toHaveBeenCalledOnce()
  })

  it('pastes text as text even when a picture of it comes along', async () => {
    const upload = vi.fn()
    const e = editor({ media: { upload } })
    await e.paste([file('image.png')], 'cells from a spreadsheet')
    expect(upload).not.toHaveBeenCalled()
  })

  it('takes nothing while read only', async () => {
    const upload = vi.fn()
    const e = editor({ readOnly: true, media: { upload } })
    await e.drop([file('a.png')])
    expect(upload).not.toHaveBeenCalled()
  })
})

describe('media slots', () => {
  it('uses the app components for media, files and uploads', async () => {
    const e = editor({
      defaultValue: 'x\n\n![a](/a.png)\n\n![b.pdf](/b.pdf)\n',
      media: { upload: () => new Promise<never>(() => {}) },
      components: {
        Media: ({ src }) => <b data-media={src} />,
        FileCard: ({ name }) => <b data-file={name} />,
        UploadPlaceholder: ({ names }) => <b data-uploading={names.join()} />,
      },
    })
    await e.paste([file('c.png')])
    await wait()
    expect(e.container.querySelector('[data-media="/a.png"]')).not.toBeNull()
    expect(e.container.querySelector('[data-file="b.pdf"]')).not.toBeNull()
    expect(e.container.querySelector('[data-uploading="c.png"]')).not.toBeNull()
  })
})

describe('links', () => {
  const open = (e: ReturnType<typeof editor>) => act(() => e.ref.current!.run('link'))
  const fill = (e: ReturnType<typeof editor>, label: string, value: string) => fireEvent.change(e.getByLabelText(label), { target: { value } })

  it('links the selection, from the toolbar command or Mod+K', async () => {
    const e = editor({ defaultValue: 'read this now' })
    e.select(5, 9)
    fireEvent.keyDown(e.container.querySelector('.cm-content')!, { key: 'k', ctrlKey: true })
    fill(e, 'Address', 'example.com')
    fireEvent.click(e.getByText('Insert'))
    expect(e.value()).toBe('read [this](https://example.com) now')
  })

  it('edits and removes an existing link', () => {
    const e = editor({ defaultValue: 'see [docs](https://a.test) here' })
    e.select(7)
    open(e)
    expect((e.getByLabelText('Address') as HTMLInputElement).value).toBe('https://a.test')
    fill(e, 'Address', '')
    fireEvent.click(e.getByText('Save'))
    expect(e.value()).toBe('see docs here')
  })

  it('will not write a script address', () => {
    const e = editor()
    open(e)
    fill(e, 'Address', 'javascript:alert(1)')
    expect((e.getByText('Insert') as HTMLButtonElement).disabled).toBe(true)
  })
})
