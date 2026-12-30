import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEventHandler, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Drawn inside the editor root (so it inherits the theme) but fixed to the viewport, so the table's scroll box can't clip it. */
export function Popover({ anchor, onClose, children, width = 220, role, label, onKeyDown, onEscape }: {
  anchor: HTMLElement; onClose: () => void; children: ReactNode; width?: number
  /** With a role, the popover gives focus back to its button on Escape and when Tab leaves it. */
  role?: 'dialog' | 'menu'
  label?: string
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>
  /** Runs before Escape moves focus. */
  onEscape?: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect()
    const h = ref.current?.offsetHeight ?? 0
    const top = r.bottom + 4 + h > window.innerHeight ? Math.max(8, r.top - 4 - h) : r.bottom + 4
    setPos({ top, left: Math.min(Math.max(8, r.left), window.innerWidth - width - 8) })
  }, [anchor, width])

  useEffect(() => {
    const down = (e: MouseEvent) => {
      const target = e.target as Node
      if (!ref.current?.contains(target) && !anchor.contains(target)) onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || (e.key !== 'Escape' && e.key !== 'Tab')) return
      const inside = !!role && !!ref.current?.contains(document.activeElement)
      const back = () => (anchor.matches('button') ? anchor : anchor.querySelector('button'))?.focus({ preventScroll: true })
      if (e.key === 'Escape') {
        if (inside) { onEscape?.(); back() }
        return onClose()
      }
      if (!inside) return
      // The popover is drawn at the end of the editor, so Tab from its edge would land somewhere unrelated.
      const stops = [...ref.current!.querySelectorAll<HTMLElement>('input, button, a[href]')].filter((el) => el.tabIndex >= 0 && !el.matches(':disabled'))
      if (role === 'dialog' && document.activeElement !== stops[e.shiftKey ? 0 : stops.length - 1]) return
      back()
      if (e.shiftKey) e.preventDefault()
      onClose()
    }
    document.addEventListener('mousedown', down, true)
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('mousedown', down, true)
      document.removeEventListener('keydown', key, true)
    }
  }, [anchor, onClose, onEscape, role])

  return createPortal(
    <div ref={ref} className="ink-dt-popover" role={role} aria-label={label} onKeyDown={onKeyDown} style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }}>
      {children}
    </div>,
    anchor.closest('.inkwellkit-root') ?? document.body,
  )
}
