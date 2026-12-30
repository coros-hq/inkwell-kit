import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDownAZ, ArrowLeft, ArrowRight, ArrowUpAZ, Calendar, Check, CheckSquare, ClipboardCopy, Code2, Hash, Link2, ListFilter, Plus, Trash2, Type, X,
  type LucideIcon,
} from 'lucide-react'
import {
  COLUMN_TYPES, PALETTE, compareCells, newId, paletteColor, parseTableSpec, serializeTableSpec,
  type CellValue, type ColumnType, type SelectOption, type TableColumn, type TableSpec,
} from './tableSpec.js'
import { useEditorUI } from './components.js'
import { Popover } from './Popover.js'
import { tableSpecToHtml, tableSpecToMarkdown } from './tableMarkdown.js'
import { writeClipboard } from './writeClipboard.js'
import { menuItems, onMenuKeyDown, setCurrentItem } from './menuKeys.js'

// An editable table drawn from a ```table block. The spec text is the source of truth:
// every edit serializes the new spec and hands it to `onChange`, which writes it back
// into the document. Without `onChange` the table is read-only.

export interface DataTableProps {
  /** The JSON inside the fence. */
  source: string
  onChange?: (source: string) => void
  /** Reveals the raw block in the editor. */
  onEditAsText?: () => void
}

const TYPE_ICONS: Record<ColumnType, LucideIcon> = {
  text: Type, number: Hash, select: ListFilter, checkbox: CheckSquare, date: Calendar, url: Link2,
}
const DEFAULT_WIDTH = 180
const MIN_WIDTH = 80

const chip = (color: string) => ({ background: `rgb(${paletteColor(color).rgb} / 0.22)`, color: paletteColor(color).hex })

/** Copies the table as Markdown and as an HTML table, so it pastes as the right one of the two wherever it lands. */
function CopyMarkdownButton({ spec }: { spec: TableSpec }) {
  const { labels, components: { Button } } = useEditorUI()
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const copy = async () => {
    const options = { untitledColumn: labels.dtUntitledColumn }
    if (!(await writeClipboard(tableSpecToMarkdown(spec, options), tableSpecToHtml(spec, options)))) return
    setCopied(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 1500)
  }
  return (
    <span className={`ink-dt-copy${copied ? ' is-copied' : ''}`} aria-live="polite">
      <Button
        label={labels.dtCopyMarkdown}
        variant="ghost"
        icon={copied ? <Check size={14} /> : <ClipboardCopy size={14} />}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => void copy()}
      >
        {copied ? labels.copied : undefined}
      </Button>
    </span>
  )
}

function Item({ icon: Icon, children, onClick, danger, active, role, tabIndex }: {
  icon?: LucideIcon; children: ReactNode; onClick: () => void; danger?: boolean; active?: boolean
  role?: 'menuitem' | 'menuitemradio'; tabIndex?: number
}) {
  return (
    <button type="button" role={role} tabIndex={tabIndex} aria-checked={role === 'menuitemradio' ? !!active : undefined} onClick={onClick} className={`ink-dt-item${danger ? ' ink-dt-danger' : ''}${active ? ' ink-dt-active' : ''}`}>
      {Icon && <Icon size={14} />}
      <span>{children}</span>
      {active && <Check size={14} />}
    </button>
  )
}

/**
 * True while an IME is composing. Its Enter confirms a candidate and its Escape cancels the
 * composition, so neither may commit or close anything. Safari reports keyCode 229 for these.
 */
const composing = (e: { nativeEvent: KeyboardEvent; keyCode: number }) => e.nativeEvent.isComposing || e.keyCode === 229

/** Tab past the last cell of a row goes to the next row's first cell, over its remove button. */
function tabToNextRow(e: React.KeyboardEvent<HTMLTableSectionElement>) {
  if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || composing(e)) return
  const cell = (e.target as HTMLElement).closest('td[data-cell]')
  // Popovers are portals: their events arrive here although their elements are elsewhere.
  if (!cell || !e.currentTarget.contains(cell) || cell.nextElementSibling?.hasAttribute('data-cell')) return
  const next = cell.parentElement!.nextElementSibling?.querySelector<HTMLElement>('td[data-cell] :is(input, button, a[href]):not(:disabled)')
  if (!next) return
  e.preventDefault()
  next.focus()
  if (next instanceof HTMLInputElement && next.type === 'text') next.select()
}

/** Commits on blur or Enter and reverts on Escape, so the document isn't rewritten per keystroke. */
function CommitInput({ value, onCommit, type = 'text', right, placeholder, disabled, label }: {
  value: string; onCommit: (v: string) => void; type?: string; right?: boolean; placeholder?: string; disabled?: boolean; label: string
}) {
  const [draft, setDraft] = useState(value)
  // Bumped on commit, so text that was stored differently (or refused) shows what was stored.
  const [commits, setCommits] = useState(0)
  useEffect(() => setDraft(value), [value, commits])
  const commit = () => {
    if (draft === value) return
    onCommit(draft)
    setCommits((n) => n + 1)
  }
  return (
    <>
    <input
      type={type}
      value={draft}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={label}
      className={`ink-dt-input${right ? ' ink-dt-right' : ''}`}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        // Neither leaves the cell, so the next Tab carries on from here.
        if (e.key === 'Enter' && !composing(e)) commit()
        if (e.key === 'Escape' && !composing(e)) setDraft(value)
        e.stopPropagation()
      }}
    />
    {/* An input cannot wrap its text on paper, so print shows this copy instead. */}
    <span className={`ink-dt-print${right ? ' ink-dt-right' : ''}`} aria-hidden="true">{draft}</span>
    </>
  )
}

function OptionMenu({ option, onPick, onDelete }: { option: SelectOption; onPick: (color: string) => void; onDelete: () => void }) {
  const { labels } = useEditorUI()
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const choose = (action: () => void) => () => { ref.current?.focus({ preventScroll: true }); action(); close() }
  const focusCurrent = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const items = menuItems(el.parentElement!)
    const current = items.find((item) => item.getAttribute('aria-checked') === 'true') ?? items[0]
    setCurrentItem(items, current)
    current?.focus({ preventScroll: true })
  }, [])
  return (
    <>
      <button ref={ref} type="button" title={labels.dtOptionColor} aria-haspopup="menu" aria-expanded={open} className="ink-dt-dot-button" onClick={() => setOpen((o) => !o)}>
        <span style={{ background: paletteColor(option.color).hex }} />
      </button>
      {open && ref.current && (
        <Popover anchor={ref.current} onClose={close} width={180} role="menu" label={labels.dtOptionColor} onKeyDown={onMenuKeyDown}>
          <div ref={focusCurrent} className="ink-dt-swatches">
            {PALETTE.map((c) => (
              <button
                key={c.name}
                type="button"
                title={c.name}
                role="menuitemradio"
                aria-checked={c.name === option.color}
                tabIndex={-1}
                className={c.name === option.color ? 'ink-dt-active' : ''}
                onClick={choose(() => onPick(c.name))}
              >
                <span style={{ background: c.hex }} />
              </button>
            ))}
          </div>
          <Item icon={Trash2} danger role="menuitem" tabIndex={-1} onClick={choose(onDelete)}>{labels.dtDeleteOption}</Item>
        </Popover>
      )}
    </>
  )
}

function SelectCell({ column, value, readOnly, onChange, onUpdateColumn, onCreate }: {
  column: TableColumn; value: CellValue | undefined; readOnly: boolean; onChange: (v: CellValue) => void; onUpdateColumn: (c: TableColumn) => void
  /** Adds the option and picks it in one write; two writes would each start from the same old table. */
  onCreate: (column: TableColumn, optionId: string) => void
}) {
  const { labels } = useEditorUI()
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const options = column.options ?? []
  const current = options.find((o) => o.id === value)
  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    ref.current?.focus({ preventScroll: true })
  }, [])

  const q = query.trim()
  const filtered = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()))
  const exact = options.find((o) => o.label.toLowerCase() === q.toLowerCase())

  const create = () => {
    const option = { id: newId(), label: q, color: PALETTE[1 + (options.length % (PALETTE.length - 1))].name }
    onCreate({ ...column, options: [...options, option] }, option.id)
    close()
  }

  return (
    <>
      <button ref={ref} type="button" disabled={readOnly} className="ink-dt-cell-button" onClick={() => setOpen((o) => !o)}>
        {current && <span className="ink-dt-chip" style={chip(current.color)}>{current.label}</span>}
      </button>
      {open && ref.current && (
        <Popover anchor={ref.current} onClose={close}>
          <input
            autoFocus
            value={query}
            placeholder={labels.dtSearchOptions}
            className="ink-dt-search"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && q && !composing(e)) {
                // Focus goes back to the cell, where this Enter would press the button and reopen the list.
                e.preventDefault()
                if (exact) { onChange(exact.id); close() } else create()
              }
              e.stopPropagation()
            }}
          />
          <div className="ink-dt-options">
            {filtered.map((o) => (
              <div key={o.id} className="ink-dt-option">
                <button type="button" onClick={() => { onChange(o.id); close() }}>
                  <span className="ink-dt-chip" style={chip(o.color)}>{o.label}</span>
                </button>
                <OptionMenu
                  option={o}
                  onPick={(color) => onUpdateColumn({ ...column, options: options.map((x) => (x.id === o.id ? { ...x, color } : x)) })}
                  onDelete={() => onUpdateColumn({ ...column, options: options.filter((x) => x.id !== o.id) })}
                />
              </div>
            ))}
            {q && !exact && <Item icon={Plus} onClick={create}>{labels.dtCreateOption.replace('{name}', q)}</Item>}
            {!filtered.length && !q && <div className="ink-dt-hint">{labels.dtTypeToCreate}</div>}
          </div>
          {current && <Item icon={X} onClick={() => { onChange(null); close() }}>{labels.dtClear}</Item>}
        </Popover>
      )}
    </>
  )
}

function ColumnHeader({ column, index, count, readOnly, onUpdate, onDelete, onMove, onSort, onResize }: {
  column: TableColumn; index: number; count: number; readOnly: boolean
  onUpdate: (c: TableColumn) => void; onDelete: () => void; onMove: (dir: -1 | 1) => void; onSort: (dir: 1 | -1) => void; onResize: (w: number) => void
}) {
  const { labels } = useEditorUI()
  const ref = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const name = useRef<HTMLInputElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const close = useCallback(() => setOpen(false), [])
  /** Closes after a choice made inside the popover, and returns to the header. */
  const done = () => { trigger.current?.focus({ preventScroll: true }); close() }
  // Escape gives up the typed name, so leaving the field must not save it.
  const revert = useCallback(() => { if (name.current) name.current.value = column.name }, [column.name])
  const title = column.name || labels.dtUntitledColumn
  const Icon = TYPE_ICONS[column.type]
  const rtl = !!ref.current && getComputedStyle(ref.current).direction === 'rtl'

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const th = ref.current?.parentElement
    if (!th) return
    const startX = e.clientX
    // The handle sits on the end edge: dragging toward the start shrinks a left-to-right column and grows a right-to-left one.
    const sign = getComputedStyle(th).direction === 'rtl' ? -1 : 1
    const startW = th.getBoundingClientRect().width
    const width = (ev: PointerEvent) => Math.round(Math.max(MIN_WIDTH, startW + sign * (ev.clientX - startX)))
    const move = (ev: PointerEvent) => { th.style.width = `${width(ev)}px` }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      onResize(width(ev))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <div ref={ref} className="ink-dt-header">
      <button ref={trigger} type="button" disabled={readOnly} aria-haspopup="dialog" aria-expanded={open} className="ink-dt-header-button" onClick={() => setOpen((o) => !o)}>
        <Icon size={14} />
        <span>{title}</span>
      </button>
      {!readOnly && <div className="ink-dt-resize" onPointerDown={startResize} />}
      {open && ref.current && (
        <Popover anchor={ref.current} onClose={close} width={230} role="dialog" label={title} onEscape={revert}>
          <input
            ref={name}
            autoFocus
            defaultValue={column.name}
            aria-label={labels.dtColumnName}
            className="ink-dt-search"
            onBlur={(e) => { if (e.target.value !== column.name) onUpdate({ ...column, name: e.target.value }) }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !composing(e)) { e.preventDefault(); done() }
              if (e.key === 'ArrowDown' && !composing(e)) {
                e.preventDefault()
                const items = menuItems(menu.current!)
                setCurrentItem(items, items[0])
                items[0]?.focus()
              }
              e.stopPropagation()
            }}
          />
          <div ref={menu} role="menu" aria-label={title} onKeyDown={onMenuKeyDown}>
            <div className="ink-dt-heading">{labels.dtType}</div>
            {COLUMN_TYPES.map((type) => (
              <Item
                key={type}
                icon={TYPE_ICONS[type]}
                role="menuitemradio"
                tabIndex={type === column.type ? 0 : -1}
                active={type === column.type}
                onClick={() => {
                  if (type !== column.type) onUpdate({ ...column, type, options: type === 'select' ? column.options ?? [] : undefined })
                }}
              >
                {labels.dtTypes[type]}
              </Item>
            ))}
            <hr role="separator" />
            <Item role="menuitem" tabIndex={-1} icon={ArrowUpAZ} onClick={() => { onSort(1); done() }}>{labels.dtSortAscending}</Item>
            <Item role="menuitem" tabIndex={-1} icon={ArrowDownAZ} onClick={() => { onSort(-1); done() }}>{labels.dtSortDescending}</Item>
            {/* "Left" and "right" are on screen, so in a right-to-left table they swap places in the column order. */}
            {(rtl ? index < count - 1 : index > 0) && <Item role="menuitem" tabIndex={-1} icon={ArrowLeft} onClick={() => { onMove(rtl ? 1 : -1); done() }}>{labels.dtMoveLeft}</Item>}
            {(rtl ? index > 0 : index < count - 1) && <Item role="menuitem" tabIndex={-1} icon={ArrowRight} onClick={() => { onMove(rtl ? -1 : 1); done() }}>{labels.dtMoveRight}</Item>}
            <hr role="separator" />
            <Item role="menuitem" tabIndex={-1} icon={Trash2} danger onClick={() => { onDelete(); done() }}>{labels.dtDeleteColumn}</Item>
          </div>
        </Popover>
      )}
    </div>
  )
}

export function DataTable({ source, onChange, onEditAsText }: DataTableProps) {
  const { labels, components: { DatePicker } } = useEditorUI()
  const readOnly = !onChange
  const parsed = useMemo(() => parseTableSpec(source), [source])
  const [spec, setSpec] = useState<TableSpec | null>('spec' in parsed ? parsed.spec : null)
  // What we last wrote, so the echo of our own change coming back as `source` doesn't reset state.
  const lastWritten = useRef<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!('spec' in parsed)) return
    if (lastWritten.current !== null && serializeTableSpec(parsed.spec) === lastWritten.current) return
    // An outside change: forget our write, or undoing and redoing back to it would be ignored.
    lastWritten.current = null
    setSpec(parsed.spec)
  }, [parsed])

  const commit = useCallback((next: TableSpec) => {
    setSpec(next)
    const text = serializeTableSpec(next)
    lastWritten.current = text
    onChange?.(text)
  }, [onChange])

  if ('error' in parsed) {
    return (
      <div className="ink-dt ink-dt-error">
        <strong>{labels.dtError}</strong>
        <code>{parsed.error}</code>
        {onEditAsText && <button type="button" onClick={onEditAsText}>{labels.chartSource}</button>}
      </div>
    )
  }
  if (!spec) return null

  const setColumn = (c: TableColumn) => commit({ ...spec, columns: spec.columns.map((x) => (x.id === c.id ? c : x)) })
  const setCell = (rowId: string, colId: string, v: CellValue) =>
    commit({ ...spec, rows: spec.rows.map((r) => (r.id === rowId ? { ...r, cells: { ...r.cells, [colId]: v } } : r)) })
  const moveColumn = (index: number, dir: -1 | 1) => {
    const columns = [...spec.columns]
    const j = index + dir
    if (j < 0 || j >= columns.length) return
    ;[columns[index], columns[j]] = [columns[j], columns[index]]
    commit({ ...spec, columns })
  }

  const cell = (col: TableColumn, rowId: string, v: CellValue | undefined) => {
    const label = col.name
    switch (col.type) {
      case 'checkbox':
        return (
          <div className="ink-dt-check">
            <input type="checkbox" aria-label={label} checked={v === true} disabled={readOnly} onChange={(e) => setCell(rowId, col.id, e.target.checked)} />
          </div>
        )
      case 'select':
        return (
          <SelectCell
            column={col}
            value={v}
            readOnly={readOnly}
            onChange={(nv) => setCell(rowId, col.id, nv)}
            onUpdateColumn={setColumn}
            onCreate={(next, optionId) => commit({
              ...spec,
              columns: spec.columns.map((x) => (x.id === next.id ? next : x)),
              rows: spec.rows.map((r) => (r.id === rowId ? { ...r, cells: { ...r.cells, [next.id]: optionId } } : r)),
            })}
          />
        )
      case 'number':
        return (
          <CommitInput
            label={label}
            right
            disabled={readOnly}
            value={v == null ? '' : String(v)}
            onCommit={(s) => setCell(rowId, col.id, s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s))}
          />
        )
      case 'date':
        return <DatePicker label={label} disabled={readOnly} value={typeof v === 'string' ? v : ''} onChange={(next) => setCell(rowId, col.id, next)} />
      case 'url': {
        const s = typeof v === 'string' ? v : ''
        return readOnly && /^(https?:|mailto:)/i.test(s)
          ? <a href={s} target="_blank" rel="noreferrer" className="ink-dt-link">{s}</a>
          : <CommitInput label={label} placeholder="https://" disabled={readOnly} value={s} onCommit={(nv) => setCell(rowId, col.id, nv)} />
      }
      default:
        return <CommitInput label={label} disabled={readOnly} value={v == null ? '' : String(v)} onCommit={(nv) => setCell(rowId, col.id, nv)} />
    }
  }

  const hasNumbers = spec.columns.some((c) => c.type === 'number')

  return (
    <div ref={rootRef} className="ink-dt">
      {(spec.title || !readOnly || spec.columns.length > 0) && (
        <div className="ink-dt-title">
          {readOnly ? (
            <span>{spec.title}</span>
          ) : (
            <>
            <input
              key={spec.title ?? ''}
              defaultValue={spec.title ?? ''}
              placeholder={labels.dtUntitled}
              aria-label={labels.dtUntitled}
              onBlur={(e) => { if (e.target.value !== (spec.title ?? '')) commit({ ...spec, title: e.target.value || undefined }) }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !composing(e)) e.currentTarget.blur()
                e.stopPropagation()
              }}
            />
            <span className="ink-dt-print" aria-hidden="true">{spec.title}</span>
            </>
          )}
          {spec.columns.length > 0 && <CopyMarkdownButton spec={spec} />}
          {onEditAsText && !readOnly && (
            <button type="button" title={labels.chartSource} aria-label={labels.chartSource} className="ink-dt-source" onClick={onEditAsText}>
              <Code2 size={14} />
            </button>
          )}
        </div>
      )}
      <div className="ink-dt-scroll">
        <table>
          <colgroup>
            {!readOnly && <col className="ink-dt-gutter" style={{ width: 28 }} />}
            {spec.columns.map((c) => <col key={c.id} style={{ width: c.width ?? DEFAULT_WIDTH }} />)}
            {!readOnly && <col className="ink-dt-gutter" style={{ width: 40 }} />}
          </colgroup>
          <thead>
            <tr>
              {!readOnly && <th className="ink-dt-gutter" />}
              {spec.columns.map((c, i) => (
                <th key={c.id} style={{ width: c.width ?? DEFAULT_WIDTH }}>
                  <ColumnHeader
                    column={c}
                    index={i}
                    count={spec.columns.length}
                    readOnly={readOnly}
                    onUpdate={setColumn}
                    onDelete={() => commit({
                      ...spec,
                      columns: spec.columns.filter((x) => x.id !== c.id),
                      rows: spec.rows.map((r) => ({ ...r, cells: Object.fromEntries(Object.entries(r.cells).filter(([k]) => k !== c.id)) })),
                    })}
                    onMove={(dir) => moveColumn(i, dir)}
                    onSort={(dir) => commit({ ...spec, rows: [...spec.rows].sort((a, b) => compareCells(c, a.cells[c.id], b.cells[c.id], dir, rootRef.current?.closest('[lang]')?.getAttribute('lang') || undefined)) })}
                    onResize={(width) => setColumn({ ...c, width })}
                  />
                </th>
              ))}
              {!readOnly && (
                <th className="ink-dt-gutter">
                  <button
                    type="button"
                    title={labels.dtAddColumn}
                    aria-label={labels.dtAddColumn}
                    className="ink-dt-add"
                    onClick={() => commit({ ...spec, columns: [...spec.columns, { id: newId(), name: `${labels.dtColumn} ${spec.columns.length + 1}`, type: 'text' }] })}
                  >
                    <Plus size={14} />
                  </button>
                </th>
              )}
            </tr>
          </thead>
          <tbody onKeyDownCapture={tabToNextRow}>
            {spec.rows.map((row) => (
              <tr key={row.id}>
                {!readOnly && (
                  <td className="ink-dt-gutter">
                    <button
                      type="button"
                      title={labels.removeRow}
                      aria-label={labels.removeRow}
                      className="ink-dt-remove"
                      onClick={() => commit({ ...spec, rows: spec.rows.filter((r) => r.id !== row.id) })}
                    >
                      <X size={14} />
                    </button>
                  </td>
                )}
                {spec.columns.map((c) => <td key={c.id} data-cell>{cell(c, row.id, row.cells[c.id])}</td>)}
                {!readOnly && <td className="ink-dt-gutter" />}
              </tr>
            ))}
            {!readOnly && (
              <tr className="ink-dt-gutter">
                <td colSpan={spec.columns.length + 2}>
                  <button type="button" className="ink-dt-new" onClick={() => commit({ ...spec, rows: [...spec.rows, { id: newId(), cells: {} }] })}>
                    <Plus size={14} /> {labels.dtNewRow}
                  </button>
                </td>
              </tr>
            )}
          </tbody>
          {hasNumbers && spec.rows.length > 0 && (
            <tfoot>
              <tr>
                {!readOnly && <td className="ink-dt-gutter" />}
                {spec.columns.map((c) => {
                  const sum = c.type === 'number'
                    ? spec.rows.reduce((s, r) => s + (typeof r.cells[c.id] === 'number' ? (r.cells[c.id] as number) : 0), 0)
                    : null
                  return (
                    <td key={c.id} className="ink-dt-sum">
                      {sum !== null && <>{labels.dtSum} <strong>{Math.round(sum * 1e6) / 1e6}</strong></>}
                    </td>
                  )
                })}
                {!readOnly && <td className="ink-dt-gutter" />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}
