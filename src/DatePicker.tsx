import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEditorUI, type DatePickerProps } from './components.js'
import { Popover } from './Popover.js'

// A calendar popover with no dependencies, styled with the editor's theme variables.
// Apps that use shadcn's Calendar can pass their own through `components.DatePicker`.

const pad = (n: number) => String(n).padStart(2, '0')
export const toISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

/** Parses `yyyy-mm-dd` as a local date; anything else is null. */
export function parseISODate(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const date = new Date(+m[1], +m[2] - 1, +m[3])
  return toISODate(date) === value ? date : null
}

/** The `lang` of the element or its nearest ancestor that sets one, if it is a locale Intl accepts. */
function localeOf(el: Element | null): string | undefined {
  const lang = el?.closest('[lang]')?.getAttribute('lang')?.trim()
  if (!lang) return undefined
  try { Intl.getCanonicalLocales(lang); return lang } catch { return undefined }
}

const firstWeekday = (locale: string | undefined) => {
  try {
    const info = (new Intl.Locale(locale ?? navigator.language) as unknown as { weekInfo?: { firstDay: number } }).weekInfo
    return (info?.firstDay ?? 7) % 7 // Intl: 1 = Monday … 7 = Sunday; here 0 = Sunday
  } catch { return 0 }
}

/** The same day of another month, or that month's last day when it is shorter. */
function addMonths(date: Date, by: number) {
  const last = new Date(date.getFullYear(), date.getMonth() + by + 1, 0).getDate()
  return new Date(date.getFullYear(), date.getMonth() + by, Math.min(date.getDate(), last))
}

const addDays = (date: Date, by: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + by)

function Calendar({ selected, onSelect, locale }: { selected: Date | null; onSelect: (date: Date) => void; locale: string | undefined }) {
  const { labels } = useEditorUI()
  const today = new Date()
  const captionId = useId()
  // The day the arrow keys are on. The month shown is always the one it is in.
  const [active, setActive] = useState(() => selected ?? today)
  const month = useMemo(() => new Date(active.getFullYear(), active.getMonth(), 1), [active.getFullYear(), active.getMonth()])
  const start = firstWeekday(locale)

  const days = useMemo(() => {
    const lead = (month.getDay() - start + 7) % 7
    return Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i))
  }, [month, start])
  const weeks = Array.from({ length: 6 }, (_, i) => days.slice(i * 7, i * 7 + 7))
  const same = (a: Date | null, b: Date) => !!a && toISODate(a) === toISODate(b)

  const grid = useRef<HTMLDivElement>(null)
  // Focus the active day when the calendar opens and after a key, but not after the month buttons.
  const follow = useRef(true)
  useEffect(() => {
    if (follow.current) grid.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus({ preventScroll: true })
    follow.current = false
  }, [active])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
    const column = (active.getDay() - start + 7) % 7
    const moves: Record<string, () => Date> = {
      ArrowLeft: () => addDays(active, rtl ? 1 : -1),
      ArrowRight: () => addDays(active, rtl ? -1 : 1),
      ArrowUp: () => addDays(active, -7),
      ArrowDown: () => addDays(active, 7),
      Home: () => addDays(active, -column),
      End: () => addDays(active, 6 - column),
      PageUp: () => addMonths(active, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(active, e.shiftKey ? 12 : 1),
    }
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    follow.current = true
    setActive(move())
  }

  return (
    <div className="ink-cal">
      <div className="ink-cal-head">
        <button type="button" aria-label={labels.dtPrevMonth} onClick={() => setActive(addMonths(active, -1))}><ChevronLeft size={16} className="ink-flip" /></button>
        <span id={captionId} aria-live="polite">{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</span>
        <button type="button" aria-label={labels.dtNextMonth} onClick={() => setActive(addMonths(active, 1))}><ChevronRight size={16} className="ink-flip" /></button>
      </div>
      <div ref={grid} className="ink-cal-grid" role="grid" aria-labelledby={captionId} onKeyDown={onKeyDown}>
        <div className="ink-cal-row" role="row">
          {weeks[0].map((d, i) => (
            <span key={i} className="ink-cal-weekday" role="columnheader" aria-label={d.toLocaleDateString(locale, { weekday: 'long' })}>
              {d.toLocaleDateString(locale, { weekday: 'short' })}
            </span>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0].getTime()} className="ink-cal-row" role="row">
            {week.map((d) => (
              <div key={d.getTime()} role="gridcell" aria-selected={same(selected, d)}>
                <button
                  type="button"
                  tabIndex={same(active, d) ? 0 : -1}
                  aria-label={d.toLocaleDateString(locale, { dateStyle: 'full' })}
                  aria-current={same(today, d) ? 'date' : undefined}
                  data-selected={same(selected, d) || undefined}
                  data-outside={d.getMonth() !== month.getMonth() || undefined}
                  data-today={same(today, d) || undefined}
                  onClick={() => onSelect(d)}
                >
                  {d.getDate()}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function DefaultDatePicker({ value, onChange, disabled, label }: DatePickerProps) {
  const { labels } = useEditorUI()
  const ref = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const date = parseISODate(value)
  // The editor's `lang` (or the page's) decides the language and the first weekday, not the browser.
  // The ref is only set after the first render, so read it in an effect.
  const [locale, setLocale] = useState<string | undefined>(undefined)
  useLayoutEffect(() => { setLocale(localeOf(ref.current)) })
  const choose = (next: string | null) => { ref.current?.focus({ preventScroll: true }); onChange(next); close() }

  return (
    <>
      <button ref={ref} type="button" disabled={disabled} aria-label={label} aria-haspopup="dialog" aria-expanded={open} className="ink-dt-date" onClick={() => setOpen((o) => !o)}>
        <span data-empty={!date || undefined}>{date ? date.toLocaleDateString(locale, { dateStyle: 'medium' }) : labels.dtPickDate}</span>
        <CalendarIcon size={14} />
      </button>
      {open && ref.current && (
        <Popover anchor={ref.current} onClose={close} width={256} role="dialog" label={label || labels.dtPickDate}>
          <Calendar selected={date} locale={locale} onSelect={(d) => choose(toISODate(d))} />
          <div className="ink-cal-foot">
            <button type="button" onClick={() => choose(null)}>{labels.dtClear}</button>
            <button type="button" onClick={() => choose(toISODate(new Date()))}>{labels.dtToday}</button>
          </div>
        </Popover>
      )}
    </>
  )
}
