import { Facet } from '@codemirror/state'
import { WidgetType, type EditorView } from '@codemirror/view'
import type { ReactNode } from 'react'
import type { EditorComponents } from './components.js'

// React content inside the document is rendered through portals from the editor
// component, not through separate React roots, so custom components keep the
// app's context (theme, translations, router …).

interface Portal { key: string; element: HTMLElement; node: ReactNode }

export class PortalStore {
  private entries = new Map<HTMLElement, Portal>()
  private listeners = new Set<() => void>()
  private snapshot: Portal[] = []
  private count = 0

  add(element: HTMLElement, node: ReactNode) {
    this.entries.set(element, { key: `ink-${this.count++}`, element, node })
    this.emit()
  }

  remove(element: HTMLElement) {
    if (this.entries.delete(element)) this.emit()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  getSnapshot = () => this.snapshot

  clear() {
    this.entries.clear()
    this.emit()
  }

  private emit() {
    this.snapshot = [...this.entries.values()]
    this.listeners.forEach((listener) => listener())
  }
}

export interface Host {
  portals: PortalStore
  /** Which slots the app replaced; unreplaced parts stay plain DOM. */
  has: (slot: keyof EditorComponents) => boolean
}

export const host = Facet.define<Host, Host>({
  combine: (values) => values[0] ?? { portals: new PortalStore(), has: () => false },
})

/** Cleanup per widget element: CodeMirror may destroy a different (equal) instance than the one that drew it. */
const disposers = new WeakMap<HTMLElement, () => void>()

/** A widget whose content is React. */
export abstract class ReactWidget extends WidgetType {
  protected tag: 'div' | 'span' = 'span'
  /** Set when the content can change the line's height. */
  protected measured = false

  abstract render(view: EditorView): ReactNode

  toDOM(view: EditorView) {
    const element = document.createElement(this.tag)
    const { portals } = view.state.facet(host)
    portals.add(element, this.render(view))
    // Content paints after the widget is measured, and can change height later.
    let observer: ResizeObserver | undefined
    if ((this.measured || this.tag === 'div') && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => view.requestMeasure())
      observer.observe(element)
    }
    disposers.set(element, () => {
      observer?.disconnect()
      portals.remove(element)
    })
    return element
  }

  destroy(element: HTMLElement) { disposers.get(element)?.() }

  // The content has its own controls; CodeMirror must not also move the caret.
  ignoreEvent() { return true }
}
