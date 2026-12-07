import { useLayoutEffect, useRef, type RefObject } from 'react'
import { acceptCompletion, completionStatus, currentCompletions, selectedCompletionIndex, setSelectedCompletion } from '@codemirror/autocomplete'
import type { EditorView } from '@codemirror/view'
import { useEditorUI, type SlashMenuItem } from './components.js'

// The app's own suggestion list. CodeMirror still filters and handles the
// keyboard; its own tooltip is hidden by CSS.

export interface SlashState {
  items: SlashMenuItem[]
  selectedIndex: number
  /** The caret, relative to the editor. */
  left: number
  top: number
  bottom: number
}

export function slashMenuState(view: EditorView, root: HTMLElement | null, set: (state: SlashState | null) => void) {
  if (completionStatus(view.state) !== 'active') return set(null)
  // Layout may not be read during an update.
  view.requestMeasure({ key: 'ink-slash', read: () => caretIn(view, root), write: (at) => queueMicrotask(() => {
    // The list can have closed or changed since it was asked for.
    if (completionStatus(view.state) !== 'active') return set(null)
    set({
      items: currentCompletions(view.state).map((c) => ({ label: c.displayLabel ?? c.label, detail: c.detail, icon: c.type })),
      selectedIndex: selectedCompletionIndex(view.state) ?? 0,
      ...at,
    })
  }) })
}

function caretIn(view: EditorView, root: HTMLElement | null) {
  let caret: { left: number; top: number; bottom: number } | null = null
  try { caret = view.coordsAtPos(view.state.selection.main.head) } catch { /* no layout (jsdom) */ }
  const box = root?.getBoundingClientRect()
  return { left: (caret?.left ?? 0) - (box?.left ?? 0), top: (caret?.top ?? 0) - (box?.top ?? 0), bottom: (caret?.bottom ?? 0) - (box?.top ?? 0) }
}

export function SlashMenuLayer({ items, selectedIndex, left, top, bottom, view }: SlashState & { view: RefObject<EditorView | null> }) {
  const { components: { SlashMenu } } = useEditorUI()
  const layer = useRef<HTMLDivElement>(null)

  // Below the caret, or above it when there is more room there; never outside the editor.
  useLayoutEffect(() => {
    const el = layer.current!
    const root = el.parentElement!
    const gap = 6
    const below = root.clientHeight - bottom - gap * 2
    const above = top - gap * 2
    const up = el.scrollHeight > below && above > below
    el.style.maxHeight = `${Math.max(120, up ? above : below)}px`
    el.style.top = `${up ? Math.max(gap, top - gap - el.offsetHeight) : bottom + gap}px`
    el.style.left = `${Math.max(gap, Math.min(left, root.clientWidth - el.offsetWidth - gap))}px`
  })

  const highlight = (index: number) => view.current?.dispatch({ effects: setSelectedCompletion(index) })
  return (
    <div ref={layer} className="ink-slash-layer" onMouseDown={(e) => e.preventDefault()}>
      <SlashMenu
        items={items}
        selectedIndex={selectedIndex}
        onHighlight={(index) => { if (index !== selectedIndex) highlight(index) }}
        onSelect={(index) => {
          highlight(index)
          if (view.current) acceptCompletion(view.current)
        }}
      />
    </div>
  )
}
