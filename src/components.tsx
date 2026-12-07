import {
  createContext, useContext, useEffect, useLayoutEffect, useRef, useState,
  type ComponentType, type CSSProperties, type MouseEvent, type ReactNode,
} from 'react'
import { Ban, Check, X } from 'lucide-react'
import type { ChartSpec } from './chartSpec.js'
import { DefaultChart } from './Chart.js'
import { resolveLabels, type Labels } from './labels.js'
import { iconSvg } from './menuIcons.js'

export type Side = 'top' | 'bottom' | 'left' | 'right'

export interface ButtonProps {
  /** Accessible name. Shown as text only through `children`. */
  label: string
  icon?: ReactNode
  children?: ReactNode
  variant: 'ghost' | 'outline' | 'primary'
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
  /** Keeps the editor's selection; forward it to the element. */
  onMouseDown: (event: MouseEvent) => void
}

export interface MenuProps {
  /** Name and icon of the button that opens the menu. The menu renders that button. */
  label: string
  icon: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where to open, away from the toolbar. */
  side: Side
  children: ReactNode
}

export interface MenuItemProps {
  label: string
  /** A color choice. */
  swatch?: string
  /** The "no color" choice. */
  reset?: boolean
  selected?: boolean
  onSelect: () => void
}

export interface DialogProps {
  /** The dialog is open for as long as it is mounted. */
  title: string
  closeLabel: string
  onClose: () => void
  onSubmit: () => void
  children: ReactNode
  footer: ReactNode
}

export interface InputProps {
  label: string
  value: string
  type?: 'text' | 'number'
  placeholder?: string
  disabled?: boolean
  onChange: (value: string) => void
}

export interface SegmentedControlProps {
  label: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
}

export interface SlashMenuItem {
  label: string
  detail?: string
  /** Built-in icon name, e.g. `ikheading1`, or the `icon` of your own command. */
  icon?: string
}

export interface SlashMenuProps {
  items: SlashMenuItem[]
  /** Moved by the arrow keys, which the editor handles. */
  selectedIndex: number
  onSelect: (index: number) => void
  onHighlight: (index: number) => void
}

export interface CheckboxProps {
  checked: boolean
  disabled: boolean
  onChange: () => void
}

export interface CodeBlockActionsProps {
  language: string
  /** The code as it is now. */
  getCode: () => string
}

export interface ChartProps {
  /** Null when the block cannot be read; `error` then says why. */
  spec: ChartSpec | null
  error: string
  source: string
  /** Both are absent while read only. */
  onEdit?: () => void
  onShowSource?: () => void
}

export interface EditorComponents {
  Button: ComponentType<ButtonProps>
  Separator: ComponentType<{ orientation: 'horizontal' | 'vertical' }>
  Menu: ComponentType<MenuProps>
  MenuItem: ComponentType<MenuItemProps>
  Dialog: ComponentType<DialogProps>
  Input: ComponentType<InputProps>
  SegmentedControl: ComponentType<SegmentedControlProps>
  SlashMenu: ComponentType<SlashMenuProps>
  Checkbox: ComponentType<CheckboxProps>
  CodeBlockActions: ComponentType<CodeBlockActionsProps>
  Chart: ComponentType<ChartProps>
}

function DefaultButton({ label, icon, children, variant, pressed, disabled, onClick, onMouseDown }: ButtonProps) {
  const iconOnly = !children
  return (
    <button
      // The primary button submits, so Enter works in dialogs.
      type={variant === 'primary' ? 'submit' : 'button'}
      className={variant === 'ghost' ? 'ink-tool' : variant === 'primary' ? 'ink-button ink-button-primary' : 'ink-button'}
      title={iconOnly ? label : undefined}
      aria-label={iconOnly ? label : undefined}
      aria-pressed={pressed}
      disabled={disabled}
      // The click does the work; a second submit would reach a form that is already gone.
      onClick={(e) => { e.preventDefault(); onClick() }}
      onMouseDown={onMouseDown}
    >
      {icon}
      {children}
    </button>
  )
}

function DefaultSeparator() {
  return <span className="ink-separator" role="separator" />
}

/** A popover beside its button, kept inside the editor. */
function DefaultMenu({ label, icon, open, onOpenChange, side, children }: MenuProps) {
  const anchor = useRef<HTMLSpanElement>(null)
  const popover = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = popover.current
    if (!el || !anchor.current) return
    const bounds = el.closest('.inkwellkit-root')!.getBoundingClientRect()
    // The positioned ancestor is the editor, or the bar's wrapper when floating.
    const origin = (el.offsetParent ?? el.parentElement!).getBoundingClientRect()
    const a = anchor.current.getBoundingClientRect()
    const gap = 8
    let left = a.left + a.width / 2 - el.offsetWidth / 2
    let top = side === 'bottom' ? a.bottom + gap : a.top - el.offsetHeight - gap
    if (side === 'left' || side === 'right') {
      left = side === 'right' ? a.right + gap : a.left - el.offsetWidth - gap
      top = a.top + a.height / 2 - el.offsetHeight / 2
    }
    const clamp = (value: number, size: number, min: number, max: number) =>
      Math.max(min + gap, Math.min(value, max - size - gap))
    el.style.left = `${clamp(left, el.offsetWidth, bounds.left, bounds.right) - origin.left}px`
    el.style.top = `${clamp(top, el.offsetHeight, bounds.top, bounds.bottom) - origin.top}px`
  }, [open, side])

  useEffect(() => {
    if (!open) return
    const outside = (event: Event) => {
      const target = event.target as Node
      if (!anchor.current?.contains(target) && !popover.current?.contains(target)) onOpenChange(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      anchor.current?.querySelector('button')?.focus()
      onOpenChange(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, onOpenChange])

  return (
    <>
      <span ref={anchor} className="ink-anchor">
        <DefaultButton
          label={label}
          icon={icon}
          variant="ghost"
          pressed={open}
          onClick={() => onOpenChange(!open)}
          onMouseDown={(e) => e.preventDefault()}
        />
      </span>
      {open && <div ref={popover} className="ink-popover" onMouseDown={(e) => e.preventDefault()}>{children}</div>}
    </>
  )
}

function DefaultMenuItem({ label, swatch, reset, selected, onSelect }: MenuItemProps) {
  if (swatch) {
    return (
      <button type="button" className="ink-swatch" title={label} aria-label={label} onClick={onSelect}>
        <span style={{ background: swatch }} />
      </button>
    )
  }
  return (
    <button type="button" className="ink-option" aria-pressed={selected} onClick={onSelect}>
      {label}
      {selected && <Check />}
      {reset && <Ban />}
    </button>
  )
}

function DefaultDialog({ title, closeLabel, onClose, onSubmit, children, footer }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = dialog.current!
    // jsdom and very old webviews have no showModal.
    if (!el.showModal) el.setAttribute('open', '')
    else if (!el.open) el.showModal()
  }, [])

  // Close the modal before handing back: while it is open the editor can't take focus.
  const after = (action: () => void) => () => { dialog.current?.close?.(); action() }

  return (
    <dialog ref={dialog} className="ink-dialog" aria-label={title} onCancel={(e) => { e.preventDefault(); after(onClose)() }}>
      <form onSubmit={(e) => { e.preventDefault(); after(onSubmit)() }}>
        <header>
          <h2>{title}</h2>
          <button type="button" className="ink-icon-button" aria-label={closeLabel} onClick={after(onClose)}><X /></button>
        </header>
        {children}
        <footer>{footer}</footer>
      </form>
    </dialog>
  )
}

function DefaultInput({ label, value, type = 'text', placeholder, disabled, onChange }: InputProps) {
  return (
    <input
      className="ink-input"
      aria-label={label}
      type={type}
      step={type === 'number' ? 'any' : undefined}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}

function DefaultSegmentedControl({ label, value, options, onChange }: SegmentedControlProps) {
  return (
    <div className="ink-segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}

// Only rendered if an app asks for it: by default CodeMirror draws the list.
function DefaultSlashMenu({ items, selectedIndex, onSelect, onHighlight }: SlashMenuProps) {
  return (
    <div className="ink-popover ink-slash">
      {items.map((item, i) => (
        <button key={i} type="button" className="ink-option" aria-pressed={i === selectedIndex} onMouseEnter={() => onHighlight(i)} onClick={() => onSelect(i)}>
          {item.label}
        </button>
      ))}
    </div>
  )
}

function DefaultCheckbox({ checked, disabled, onChange }: CheckboxProps) {
  return <input type="checkbox" className="cm-task-checkbox" checked={checked} disabled={disabled} onChange={onChange} />
}

function DefaultCodeBlockActions({ getCode }: CodeBlockActionsProps) {
  const { labels } = useEditorUI()
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="cm-code-copy"
      onClick={() => {
        void navigator.clipboard.writeText(getCode())
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
    >
      {copied ? labels.copied : labels.copy}
    </button>
  )
}

export const DEFAULT_COMPONENTS: EditorComponents = {
  Button: DefaultButton,
  Separator: DefaultSeparator,
  Menu: DefaultMenu,
  MenuItem: DefaultMenuItem,
  Dialog: DefaultDialog,
  Input: DefaultInput,
  SegmentedControl: DefaultSegmentedControl,
  SlashMenu: DefaultSlashMenu,
  Checkbox: DefaultCheckbox,
  CodeBlockActions: DefaultCodeBlockActions,
  Chart: DefaultChart,
}

export interface EditorUI {
  components: EditorComponents
  labels: Labels
}

export const EditorUIContext = createContext<EditorUI | null>(null)

export function useEditorUI(): EditorUI {
  return useContext(EditorUIContext) ?? { components: DEFAULT_COMPONENTS, labels: resolveLabels() }
}

/** An icon from the built-in set, for custom slash menus. */
export function MenuIcon({ name, size = 14, style }: { name: string; size?: number; style?: CSSProperties }) {
  return <span aria-hidden="true" style={{ display: 'inline-flex', ...style }} dangerouslySetInnerHTML={{ __html: iconSvg(name, size) }} />
}
