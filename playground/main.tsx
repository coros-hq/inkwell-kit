import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Calendar as CalendarIcon, ClipboardPaste, FileText, Moon, Printer, RotateCcw, Sun, Keyboard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import './styles.css'
import SAMPLE from './samples/english.md?raw'
import zhHansSample from '../test/cjk/zh-hans.md?raw'
import zhHantSample from '../test/cjk/zh-hant.md?raw'
import jaSample from '../test/cjk/ja.md?raw'
import printSample from '../test/print/fixture.md?raw'
import { keysSample } from './keys-sample'
import { urduSample } from './urdu-sample'
import wordHtml from '../test/paste/fixtures/hand-made-word.html?raw'
import docsHtml from '../test/paste/fixtures/hand-made-google-docs.html?raw'
import notionHtml from '../test/paste/fixtures/hand-made-notion.html?raw'
import webHtml from '../test/paste/fixtures/hand-made-web-page.html?raw'
import arabicSample from '../test/rtl/arabic.md?raw'
import { InkwellKit, TOOLBAR_POSITIONS, toPortableMarkdown, type EditorComponents, type InkwellKitHandle, type ToolbarPosition } from '../src'
import ur from '../src/locales/ur'
import zh from '../src/locales/zh'
import ja from '../src/locales/ja'
import zhHant from './zh-hant-labels'

/** The playground's own shadcn parts, plugged into the editor. */
const OWN_COMPONENTS: Partial<EditorComponents> = {
  Button: ({ label, icon, children, variant, pressed, disabled, onClick, onMouseDown }) => (
    <Button
      type="button"
      variant={variant === 'primary' ? 'default' : variant}
      className={pressed ? 'bg-accent' : undefined}
      size="sm"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      onMouseDown={onMouseDown}
    >
      {icon}
      {children}
    </Button>
  ),
  DatePicker: ({ value, onChange, disabled, label }) => {
    const [y, m, d] = value.split('-').map(Number)
    const date = value ? new Date(y, m - 1, d) : undefined
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="ghost" aria-label={label} disabled={disabled} className="h-[38px] w-full justify-between rounded-none px-2.5 font-normal">
            <span className={date ? undefined : 'text-muted-foreground/60'}>{date ? date.toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Pick a date'}</span>
            <CalendarIcon className="text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={date}
            defaultMonth={date}
            onSelect={(next) => onChange(next ? `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}` : null)}
          />
        </PopoverContent>
      </Popover>
    )
  },
  Checkbox: ({ checked, disabled, onChange }) => <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />,
}

// Copies a fixture to the clipboard as text/html, like a real copy from another app would.
const PASTE_SOURCES = { Word: wordHtml, 'Google Docs': docsHtml, Notion: notionHtml, 'Web page': webHtml }
const copyAsHtml = async (html: string) => {
  const text = new DOMParser().parseFromString(html, 'text/html').body.innerText
  await navigator.clipboard.write([new ClipboardItem({
    'text/html': new Blob([html], { type: 'text/html' }),
    'text/plain': new Blob([text], { type: 'text/plain' }),
  })])
}

/** The label pack that goes with each sample's `lang`. */
const LABELS: Record<string, typeof ur> = { 'zh-Hans': zh, 'zh-Hant': zhHant, ja, ur }

const NOTES = [
  { id: 'roadmap', title: 'Roadmap' },
  { id: 'meeting', title: 'Meeting notes' },
]

function App() {
  const [value, setValue] = useState(SAMPLE)
  const editor = useRef<InkwellKitHandle>(null)
  const [mode, setMode] = useState<'live' | 'source'>('live')
  const [dir, setDir] = useState<'auto' | 'ltr' | 'rtl'>('auto')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [readOnly, setReadOnly] = useState(false)
  /** Set by the Chinese, Japanese and Urdu samples, and cleared by Reset. */
  const [lang, setLang] = useState<string | undefined>()
  const [ownComponents, setOwnComponents] = useState(false)
  const [richPaste, setRichPaste] = useState(true)
  const [copied, setCopied] = useState('')
  const [opened, setOpened] = useState('')
  const [testCopy, setTestCopy] = useState(false)
  const [pasted, setPasted] = useState('')
  const [toolbarPosition, setToolbarPosition] = useState<ToolbarPosition>(() => {
    const saved = localStorage.getItem('toolbar-position') as ToolbarPosition
    return TOOLBAR_POSITIONS.includes(saved) ? saved : 'floating'
  })

  // The editor reads the shadcn variables, which `.dark` swaps.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  return (
    <div className="flex h-screen flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b px-3 py-2">
        <ToggleGroup
          type="single"
          value={mode}
          onValueChange={(next) => next && setMode(next as 'live' | 'source')}
          aria-label="Editor mode"
        >
          <ToggleGroupItem value="live">Live</ToggleGroupItem>
          <ToggleGroupItem value="source">Source</ToggleGroupItem>
        </ToggleGroup>
        <label className="flex items-center gap-2 text-sm font-medium">
          <Switch checked={readOnly} onCheckedChange={setReadOnly} />
          Read only
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <Switch checked={ownComponents} onCheckedChange={setOwnComponents} />
          Own components
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <Switch checked={richPaste} onCheckedChange={setRichPaste} />
          Rich paste
        </label>
        <span className="flex items-center gap-1 text-sm">
          Copy HTML from:
          {Object.entries(PASTE_SOURCES).map(([name, html]) => (
            <Button key={name} variant="outline" size="sm" onClick={() => copyAsHtml(html).then(() => setCopied(name))}>
              {name}
            </Button>
          ))}
          <span data-testid="copied" className="text-muted-foreground">{copied && `copied ${copied}, now paste`}</span>
        </span>
        <span data-testid="status" className="ml-auto text-sm text-muted-foreground">
          {value.length} characters {opened}
        </span>
        <Button variant="outline" size="sm" onClick={() => { setLang(undefined); setDir('auto'); setValue(keysSample) }} title="A data table with every cell type, and what to press">
          <Keyboard />
          Keys test
        </Button>
        <Button variant="outline" size="sm" onClick={() => setValue(printSample)} title="Several pages: tables, a data table, code, math, an image, a chart">
          <FileText />
          Print sample
        </Button>
        <Button variant="outline" size="sm" onClick={() => void editor.current?.print()} title="ref.print(): waits for images, then opens the print dialog">
          <Printer />
          Print
        </Button>
        <Button
          variant={testCopy ? 'default' : 'outline'}
          size="sm"
          onClick={() => setTestCopy((on) => !on)}
          title="Shows what a copied table looks like pasted, and toPortableMarkdown() of the document"
        >
          <ClipboardPaste />
          Test copy
        </Button>
        {([['简体中文', 'zh-Hans', zhHansSample], ['繁體中文', 'zh-Hant', zhHantSample], ['日本語', 'ja', jaSample]] as const).map(([name, tag, sample]) => (
          <Button key={tag} variant="outline" size="sm" title={`Sample document with lang="${tag}"`} onClick={() => { setLang(tag); setDir('auto'); setValue(sample) }}>
            {name}
          </Button>
        ))}
        <Button variant="outline" size="sm" title='Urdu sample with lang="ur", dir="rtl" and the draft Urdu labels' onClick={() => { setLang('ur'); setDir('rtl'); setValue(urduSample) }}>
          اردو
        </Button>
        <Button
          variant={dir === 'auto' ? 'outline' : 'default'}
          size="sm"
          onClick={() => setDir((d) => (d === 'auto' ? 'rtl' : d === 'rtl' ? 'ltr' : 'auto'))}
          title="The dir prop: auto (each line follows its text), rtl or ltr (forced)"
        >
          dir: {dir}
        </Button>
        <Button variant="outline" size="sm" onClick={() => { setLang(undefined); setValue(arabicSample) }} title="An Arabic, Persian and Urdu sample for the dir prop">
          عربي
        </Button>
        <Button variant="outline" size="sm" onClick={() => { setLang(undefined); setDir('auto'); setValue(SAMPLE) }}>
          <RotateCcw />
          Reset
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        >
          {theme === 'light' ? <Moon /> : <Sun />}
        </Button>
      </header>
      <main className="min-h-0 flex-1">
        <InkwellKit
          ref={editor}
          value={value}
          onChange={setValue}
          mode={mode}
          lang={lang}
          labels={lang ? LABELS[lang] : undefined}
          dir={dir}
          readOnly={readOnly}
          features={{ richPaste }}
          components={ownComponents ? OWN_COMPONENTS : undefined}
          toolbarPosition={toolbarPosition}
          onToolbarPositionChange={(next) => {
            setToolbarPosition(next)
            localStorage.setItem('toolbar-position', next)
          }}
          placeholder="Write something…"
          // Kept in memory only, with a pretend two-second transfer to show progress.
          media={{
            upload: async (file, onProgress) => {
              for (let step = 1; step <= 20; step++) {
                await new Promise((resolve) => setTimeout(resolve, 100))
                onProgress(step / 20)
              }
              return { url: URL.createObjectURL(file) }
            },
          }}
          links={{
            search: (q) => NOTES.filter((n) => n.title.toLowerCase().includes(q.toLowerCase())),
            open: (target) => setOpened(`· opened ${target.type === 'note' ? target.id : target.target}`),
          }}
        />
      </main>
      {testCopy && (
        <section className="grid max-h-[40vh] shrink-0 grid-cols-3 gap-3 overflow-auto border-t p-3 text-sm">
          <label className="flex flex-col gap-1 font-medium">
            Paste here: a plain-text field gets the markdown
            <textarea className="min-h-32 rounded-md border bg-background p-2 font-mono text-xs font-normal" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Click “Copy as Markdown” on a table, then paste" />
          </label>
          <div className="flex flex-col gap-1 font-medium">
            Paste here: a rich field gets a real table
            <div
              contentEditable
              suppressContentEditableWarning
              aria-label="Rich paste target"
              className="min-h-32 rounded-md border bg-background p-2 font-normal [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2"
            />
          </div>
          <div className="flex flex-col gap-1 font-medium">
            toPortableMarkdown(document)
            <pre className="min-h-32 overflow-auto rounded-md border bg-muted p-2 font-mono text-xs font-normal">{toPortableMarkdown(value)}</pre>
          </div>
        </section>
      )}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
