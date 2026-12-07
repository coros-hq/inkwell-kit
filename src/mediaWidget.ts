import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { createElement, Fragment, useEffect, useRef, useState } from 'react'
import { editorConfig } from './config.js'
import { useEditorUI } from './components.js'
import { allowedSource, isSafeUrl, mediaKind } from './media.js'
import { ReactWidget } from './portals.js'

interface SlotProps {
  url: string
  alt: string
  resolve: () => string | Promise<string>
  onShowSource?: (target: Element) => void
}

function MediaSlot({ url, alt, resolve, onShowSource }: SlotProps) {
  const { components: { Media, FileCard } } = useEditorUI()
  const anchor = useRef<HTMLSpanElement>(null)
  const [source, setSource] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    // A failing resolver leaves the name showing.
    new Promise<string>((done) => done(resolve()))
      .then((resolved) => { if (current) setSource(allowedSource(url, resolved)) })
      .catch(() => { if (current) setSource(null) })
    return () => { current = false }
  }, [url])

  const kind = mediaKind(url, alt)
  const show = onShowSource && (() => onShowSource(anchor.current!))
  const content = source === null
    ? createElement('span', { className: 'ink-media-pending' }, alt || url)
    : kind === 'file'
      ? createElement(FileCard, { src: source, name: alt || url.split(/[?#]/)[0].split('/').pop() || url, onShowSource: show })
      : createElement(Media, { kind, src: source, alt, onShowSource: show })
  return createElement(Fragment, null, createElement('span', { ref: anchor, hidden: true }), content)
}

class MediaWidget extends ReactWidget {
  protected measured = true

  constructor(readonly url: string, readonly alt: string, readonly readOnly: boolean) { super() }

  // Position is left out so typing above doesn't restart a playing video.
  eq(other: MediaWidget) {
    return other.url === this.url && other.alt === this.alt && other.readOnly === this.readOnly
  }

  toDOM(view: EditorView) {
    const element = super.toDOM(view)
    element.className = 'cm-media'
    return element
  }

  render(view: EditorView) {
    return createElement(MediaSlot, {
      url: this.url,
      alt: this.alt,
      resolve: () => view.state.facet(editorConfig)().media?.resolveUrl?.(this.url) ?? this.url,
      ...(this.readOnly ? {} : {
        onShowSource: (target: Element) => {
          const element = target.closest<HTMLElement>('.cm-media')
          if (!element) return
          view.dispatch({ selection: { anchor: view.posAtDOM(element) }, scrollIntoView: true })
          view.focus()
        },
      }),
    })
  }
}

/** The preview for an image node, or null to leave it as text. */
export function mediaWidget(state: EditorState, node: { from: number; to: number; getChild: (name: string) => { from: number; to: number } | null; getChildren: (name: string) => { from: number; to: number }[] }) {
  const address = node.getChild('URL')
  const marks = node.getChildren('LinkMark')
  if (!address || marks.length < 2) return null
  const url = state.sliceDoc(address.from, address.to).replace(/^<|>$/g, '')
  const alt = state.sliceDoc(marks[0].to, marks[1].from).replace(/\\(.)/g, '$1')
  // With a resolver the app decides what an address means.
  if (!state.facet(editorConfig)().media?.resolveUrl && !isSafeUrl(url)) return null
  return new MediaWidget(url, alt, state.readOnly)
}
