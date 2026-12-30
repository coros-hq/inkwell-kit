import { useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import type { EditorView } from '@codemirror/view'
import {
  Baseline, Bold, ChartColumn, Code, Ellipsis, Heading1, Heading2, Heading3, Highlighter, Image, Italic, Link, List,
  ListOrdered, ListTodo, Palette, Paperclip, Quote, Redo2, SquareCode, Strikethrough, Table, Table2, Underline, Undo2, type LucideIcon,
} from 'lucide-react'
import { runCommand, type CommandId, type EditorSnapshot } from './commands.js'
import { useEditorUI, type Side } from './components.js'
import type { Features } from './features.js'

export const TOOLBAR_POSITIONS = ['floating', 'top', 'bottom', 'left', 'right'] as const
export type ToolbarPosition = (typeof TOOLBAR_POSITIONS)[number]

/** A button of your own. */
export interface CustomToolbarItem {
  label: string
  icon: ReactNode
  onClick: (view: EditorView) => void
  isActive?: (state: EditorSnapshot) => boolean
}

type ColorMenuId = 'highlight' | 'textColor' | 'bulletColor'

/** A command, a color menu, the position menu, a divider (`|`) or your own button. */
export type ToolbarItem = Exclude<CommandId, ColorMenuId> | ColorMenuId | 'position' | '|' | CustomToolbarItem

export const DEFAULT_TOOLBAR: ToolbarItem[] = [
  'bold', 'italic', 'underline', 'strikethrough', 'code', '|',
  'heading1', 'heading2', 'heading3', '|',
  'bulletList', 'numberedList', 'todoList', 'quote', '|',
  'link', 'image', 'file', 'table', 'codeBlock', 'chart', '|',
  'highlight', 'textColor', 'bulletColor', '|',
  'position',
]

/** What a toolbar you render yourself gets to work with. */
export interface ToolbarApi {
  run: (id: CommandId, color?: string | null) => void
  state: EditorSnapshot
  view: EditorView | null
  position: ToolbarPosition
  setPosition: (position: ToolbarPosition) => void
  vertical: boolean
}

const ICONS: Record<CommandId, LucideIcon> = {
  bold: Bold, italic: Italic, underline: Underline, strikethrough: Strikethrough, code: Code,
  heading1: Heading1, heading2: Heading2, heading3: Heading3,
  bulletList: List, numberedList: ListOrdered, todoList: ListTodo, quote: Quote,
  link: Link, image: Image, file: Paperclip,
  table: Table, dataTable: Table2, codeBlock: SquareCode, chart: ChartColumn, undo: Undo2, redo: Redo2,
  highlight: Highlighter, textColor: Baseline, bulletColor: Palette,
}

export const COLORS = {
  gray: '#8b8d98', red: '#e5484d', orange: '#f76b15', yellow: '#e5b400',
  green: '#30a46c', blue: '#3e63dd', purple: '#8e4ec6', pink: '#d6409f',
} as const

const RESET_LABEL = { highlight: 'removeHighlight', textColor: 'defaultColor', bulletColor: 'defaultBulletColor' } as const

const NEEDS: Partial<Record<CommandId, keyof Features>> = {
  image: 'media', file: 'media', table: 'tables', dataTable: 'dataTables', chart: 'charts', highlight: 'highlights', textColor: 'highlights', bulletColor: 'highlights',
}

const isColorMenu = (item: ToolbarItem): item is ColorMenuId => typeof item === 'string' && item in RESET_LABEL

/** Splits at dividers, dropping switched-off features and empty groups. */
function toGroups(items: ToolbarItem[], features: Features, uploads: boolean) {
  const groups: Exclude<ToolbarItem, '|'>[][] = [[]]
  for (const item of items) {
    if (item === '|') { groups.push([]); continue }
    const feature = typeof item === 'string' && item !== 'position' ? NEEDS[item] : undefined
    // Without somewhere to put files, there is nothing for these buttons to do.
    if (!uploads && (item === 'image' || item === 'file')) continue
    if (!feature || features[feature]) groups[groups.length - 1].push(item)
  }
  return groups.filter((group) => group.length)
}

interface ToolbarProps {
  items: ToolbarItem[]
  features: Features
  uploads: boolean
  view: RefObject<EditorView | null>
  state: EditorSnapshot
  position: ToolbarPosition
  onPositionChange: (position: ToolbarPosition) => void
}

export function Toolbar({ items, features, uploads, view, state, position, onPositionChange }: ToolbarProps) {
  const { components: { Button, Menu, MenuItem, Separator }, labels } = useEditorUI()
  const [menu, setMenu] = useState<string | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const vertical = position === 'left' || position === 'right'
  // Positions are physical (screen sides), so the menu side is too, whatever the text direction.
  const side: Side = position === 'top' ? 'bottom' : position === 'left' ? 'right' : position === 'right' ? 'left' : 'top'

  const run = (action: (view: EditorView) => void) => {
    setMenu(null)
    const target = view.current
    if (!target) return
    action(target)
  }
  // A menu from a component library hands focus back to its button when it closes.
  // Some restore it only after a closing animation, so take it back a second time then.
  const runFromMenu = (action: (view: EditorView) => void) => {
    run(action)
    setTimeout(() => setTimeout(() => view.current?.focus()))
    setTimeout(() => {
      const focused = document.activeElement
      if (focused === document.body || bar.current?.contains(focused)) view.current?.focus()
    }, 300)
  }

  const openChange = (name: string) => (open: boolean) => setMenu((current) => (open ? name : current === name ? null : current))

  const render = (item: Exclude<ToolbarItem, '|'>, key: string) => {
    if (item === 'position') {
      return (
        <Menu key={key} label={labels.toolbarPosition} icon={<Ellipsis />} side={side} open={menu === key} onOpenChange={openChange(key)}>
          <div className="ink-options">
            {TOOLBAR_POSITIONS.map((option) => (
              <MenuItem key={option} label={labels[option]} selected={option === position} onSelect={() => { setMenu(null); onPositionChange(option) }} />
            ))}
          </div>
        </Menu>
      )
    }
    if (isColorMenu(item)) {
      const Icon = ICONS[item]
      return (
        <Menu key={key} label={labels[item]} icon={<Icon />} side={side} open={menu === key} onOpenChange={openChange(key)}>
          <div className="ink-swatches">
            {Object.entries(COLORS).map(([color, hex]) => (
              <MenuItem key={color} label={labels[color as keyof typeof COLORS]} swatch={hex} onSelect={() => runFromMenu((v) => runCommand(v, item, color))} />
            ))}
          </div>
          <div className="ink-options">
            <MenuItem label={labels[RESET_LABEL[item]]} reset onSelect={() => runFromMenu((v) => runCommand(v, item, null))} />
          </div>
        </Menu>
      )
    }
    const custom = typeof item === 'object'
    const Icon = custom ? null : ICONS[item]
    return (
      <Button
        key={key}
        label={custom ? item.label : labels[item]}
        icon={custom ? item.icon : Icon && <Icon />}
        variant="ghost"
        pressed={custom ? item.isActive?.(state) : state.active[item]}
        disabled={item === 'undo' ? !state.canUndo : item === 'redo' ? !state.canRedo : undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => run(custom ? item.onClick : (v) => runCommand(v, item))}
      />
    )
  }

  const moveFocus = (e: KeyboardEvent<HTMLDivElement>) => {
    // Arrow keys follow what is seen: in a right-to-left bar, Left moves to the next button.
    const rtl = !vertical && getComputedStyle(e.currentTarget).direction === 'rtl'
    const [next, previous] = vertical ? ['ArrowDown', 'ArrowUp'] : rtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft']
    const step = { [next]: 1, [previous]: -1 }[e.key]
    if (!step) return
    // An open menu sits inside the bar but has its own keys.
    const buttons = [...e.currentTarget.querySelectorAll('button')].filter((button) => !button.closest('[role="menu"]'))
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    buttons[(at + step + buttons.length) % buttons.length]?.focus()
    e.preventDefault()
  }

  return (
    <div
      ref={bar}
      className="ink-toolbar"
      role="toolbar"
      aria-label={labels.toolbar}
      aria-orientation={vertical ? 'vertical' : 'horizontal'}
      onKeyDown={moveFocus}
      // The scrollbar is hidden, so let a plain mouse wheel scroll a bar that doesn't fit.
      onWheel={(e) => { if (!vertical && !e.deltaX) e.currentTarget.scrollLeft += getComputedStyle(e.currentTarget).direction === 'rtl' ? -e.deltaY : e.deltaY }}
      onScroll={() => setMenu(null)}
    >
      {toGroups(items, features, uploads).map((group, i) => (
        <div key={i} className="ink-tool-group">
          {i > 0 && <Separator orientation={vertical ? 'horizontal' : 'vertical'} />}
          {group.map((item, j) => render(item, `${i}-${j}`))}
        </div>
      ))}
    </div>
  )
}
