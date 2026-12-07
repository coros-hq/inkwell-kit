import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import type { EditorView } from '@codemirror/view'
import {
  Baseline, Ban, Bold, ChartColumn, Check, Code, Ellipsis, Heading1, Heading2, Heading3, Highlighter, Italic, List,
  ListOrdered, ListTodo, Palette, Quote, SquareCode, Strikethrough, Table, Underline, type LucideIcon,
} from 'lucide-react'
import { chartBuilder } from './charts.js'
import { applyBlockFormat, applyBulletColorFormat, applyColorFormat, applyInlineFormat, insertBlock } from './formatting.js'

export const TOOLBAR_POSITIONS = ['floating', 'top', 'bottom', 'left', 'right'] as const
export type ToolbarPosition = (typeof TOOLBAR_POSITIONS)[number]

const COLORS = {
  gray: '#8b8d98', red: '#e5484d', orange: '#f76b15', yellow: '#e5b400',
  green: '#30a46c', blue: '#3e63dd', purple: '#8e4ec6', pink: '#d6409f',
}

type Item = [label: string, icon: LucideIcon, run: (view: EditorView) => void]

const inline = (prefix: string, suffix = prefix) => (view: EditorView) => applyInlineFormat(view, prefix, suffix)
const block = (prefix: string) => (view: EditorView) => applyBlockFormat(view, prefix)

const GROUPS: Item[][] = [
  [
    ['Bold', Bold, inline('**')],
    ['Italic', Italic, inline('_')],
    ['Underline', Underline, inline('<u>', '</u>')],
    ['Strikethrough', Strikethrough, inline('~~')],
    ['Inline code', Code, inline('`')],
  ],
  [
    ['Heading 1', Heading1, block('# ')],
    ['Heading 2', Heading2, block('## ')],
    ['Heading 3', Heading3, block('### ')],
  ],
  [
    ['Bullet list', List, block('- ')],
    ['Numbered list', ListOrdered, block('1. ')],
    ['To-do list', ListTodo, block('- [ ] ')],
    ['Quote', Quote, block('> ')],
  ],
  [
    ['Insert table', Table, (v) => insertBlock(v, '| Column 1 | Column 2 |\n| -------- | -------- |\n| Cell     | Cell     |')],
    ['Insert code block', SquareCode, (v) => insertBlock(v, '```\n\n```', 4)],
    ['Insert chart', ChartColumn, (v) => {
      const at = v.state.selection.main.head
      v.state.facet(chartBuilder)({ from: at, to: at })
    }],
  ],
]

type MenuName = 'highlight' | 'text' | 'bullet' | 'position'

const COLOR_MENUS: [MenuName, string, LucideIcon, string][] = [
  ['highlight', 'Highlight', Highlighter, 'Remove highlight'],
  ['text', 'Text color', Baseline, 'Default color'],
  ['bullet', 'Bullet color', Palette, 'Default bullet color'],
]

/** A popover beside its button, opening away from the bar and kept inside the editor. */
function Popover({ anchor, position, children }: { anchor: HTMLElement; position: ToolbarPosition; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current!
    const bounds = el.closest('.inkwellkit-root')!.getBoundingClientRect()
    // The positioned ancestor is the editor, or the bar's wrapper when floating.
    const origin = (el.offsetParent ?? el.parentElement!).getBoundingClientRect()
    const a = anchor.getBoundingClientRect()
    const gap = 8
    let left = a.left + a.width / 2 - el.offsetWidth / 2
    let top = position === 'top' ? a.bottom + gap : a.top - el.offsetHeight - gap
    if (position === 'left' || position === 'right') {
      left = position === 'left' ? a.right + gap : a.left - el.offsetWidth - gap
      top = a.top + a.height / 2 - el.offsetHeight / 2
    }
    const clamp = (value: number, size: number, min: number, max: number) =>
      Math.max(min + gap, Math.min(value, max - size - gap))
    el.style.left = `${clamp(left, el.offsetWidth, bounds.left, bounds.right) - origin.left}px`
    el.style.top = `${clamp(top, el.offsetHeight, bounds.top, bounds.bottom) - origin.top}px`
  }, [anchor, position])

  return <div ref={ref} className="ink-popover" onMouseDown={(e) => e.preventDefault()}>{children}</div>
}

interface ToolbarProps {
  view: RefObject<EditorView | null>
  position: ToolbarPosition
  onPositionChange: (position: ToolbarPosition) => void
}

export function Toolbar({ view, position, onPositionChange }: ToolbarProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const [menu, setMenu] = useState<{ name: MenuName; anchor: HTMLElement } | null>(null)
  const vertical = position === 'left' || position === 'right'

  useEffect(() => {
    if (!menu) return
    const outside = (e: Event) => { if (!wrap.current?.contains(e.target as Node)) setMenu(null) }
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      menu.anchor.focus()
      setMenu(null)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])

  const run = (action: (view: EditorView) => void) => {
    setMenu(null)
    if (view.current) action(view.current)
  }

  const pickColor = (name: MenuName, color: string | null) => run((v) => {
    if (name === 'bullet') applyBulletColorFormat(v, color)
    else if (name !== 'position') applyColorFormat(v, name, color)
  })

  const button = (label: string, Icon: LucideIcon, onClick: (anchor: HTMLElement) => void, expanded?: boolean) => (
    <button
      key={label}
      type="button"
      className="ink-tool"
      title={label}
      aria-label={label}
      aria-expanded={expanded}
      // Keep the editor's selection when clicking with the mouse.
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => onClick(e.currentTarget)}
    >
      <Icon />
    </button>
  )

  const menuButton = (name: MenuName, label: string, icon: LucideIcon) =>
    button(label, icon, (anchor) => setMenu(menu?.name === name ? null : { name, anchor }), menu?.name === name)

  const moveFocus = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { [vertical ? 'ArrowDown' : 'ArrowRight']: 1, [vertical ? 'ArrowUp' : 'ArrowLeft']: -1 }[e.key]
    if (!step) return
    const buttons = [...e.currentTarget.querySelectorAll('button')]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(at + step + buttons.length) % buttons.length]?.focus()
    e.preventDefault()
  }

  return (
    <div ref={wrap} className="ink-toolbar-wrap">
      <div
        className="ink-toolbar"
        role="toolbar"
        aria-label="Formatting"
        aria-orientation={vertical ? 'vertical' : 'horizontal'}
        onKeyDown={moveFocus}
        // The scrollbar is hidden, so let a plain mouse wheel scroll a bar that doesn't fit.
        onWheel={(e) => { if (!vertical && !e.deltaX) e.currentTarget.scrollLeft += e.deltaY }}
        onScroll={() => setMenu(null)}
      >
        {GROUPS.map((group, i) => (
          <div key={i} className="ink-tool-group">
            {group.map(([label, icon, action]) => button(label, icon, () => run(action)))}
          </div>
        ))}
        <div className="ink-tool-group">
          {COLOR_MENUS.map(([name, label, icon]) => menuButton(name, label, icon))}
        </div>
        <div className="ink-tool-group">{menuButton('position', 'Toolbar position', Ellipsis)}</div>
      </div>

      {menu && (
        <Popover key={menu.name} anchor={menu.anchor} position={position}>
          {menu.name === 'position' ? (
            <div role="radiogroup" aria-label="Toolbar position">
              {TOOLBAR_POSITIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={option === position}
                  className="ink-option"
                  onClick={() => { setMenu(null); onPositionChange(option) }}
                >
                  {option === 'floating' ? 'Floating' : `Dock ${option}`}
                  {option === position && <Check />}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="ink-swatches">
                {Object.entries(COLORS).map(([color, hex]) => (
                  <button key={color} type="button" className="ink-swatch" title={color} aria-label={color} onClick={() => pickColor(menu.name, color)}>
                    <span style={{ background: hex }} />
                  </button>
                ))}
              </div>
              <button type="button" className="ink-option" onClick={() => pickColor(menu.name, null)}>
                {COLOR_MENUS.find(([name]) => name === menu.name)![3]}
                <Ban />
              </button>
            </>
          )}
        </Popover>
      )}
    </div>
  )
}
