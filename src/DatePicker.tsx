import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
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

function Calendar({ selected, onSelect, locale }: { selected: Date | null; onSelect: (date: Date) => void; locale: string | undefined }) {
  const { labels } = useEditorUI()
  const today = new Date()
  const [month, setMonth] = useState(() => { const d = selected ?? today; return new Date(d.getFullYear(), d.getMonth(), 1) })
  const start = firstWeekday(locale)

  const days = useMemo(() => {
    const lead = (month.getDay() - start + 7) % 7
    return Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), 1 - lead + i))
  }, [month, start])
  const weekdays = days.slice(0, 7).map((d) => d.toLocaleDateString(locale, { weekday: 'short' }))
  const step = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))
  const same = (a: Date | null, b: Date) => !!a && toISODate(a) === toISODate(b)

  return (
    <div className="ink-cal">
      <div className="ink-cal-head">
        <button type="button" aria-label={labels.dtPrevMonth} onClick={() => step(-1)}><ChevronLeft size={16} className="ink-flip" /></button>
        <span aria-live="polite">{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</span>
        <button type="button" aria-label={labels.dtNextMonth} onClick={() => step(1)}><ChevronRight size={16} className="ink-flip" /></button>
      </div>
      <div className="ink-cal-grid" role="grid">
        {weekdays.map((w, i) => <span key={i} className="ink-cal-weekday">{w}</span>)}
        {days.map((d) => (
          <button
            key={d.getTime()}
            type="button"
            aria-label={d.toLocaleDateString(locale, { dateStyle: 'full' })}
            aria-pressed={same(selected, d)}
            data-outside={d.getMonth() !== month.getMonth() || undefined}
            data-today={same(today, d) || undefined}
            onClick={() => onSelect(d)}
          >
            {d.getDate()}
          </button>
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
  const choose = (next: string | null) => { onChange(next); close() }

  return (
    <>
      <button ref={ref} type="button" disabled={disabled} aria-label={label} className="ink-dt-date" onClick={() => setOpen((o) => !o)}>
        <span data-empty={!date || undefined}>{date ? date.toLocaleDateString(locale, { dateStyle: 'medium' }) : labels.dtPickDate}</span>
        <CalendarIcon size={14} />
      </button>
      {open && ref.current && (
        <Popover anchor={ref.current} onClose={close} width={256}>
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
