import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Moon, RotateCcw, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import './styles.css'
import { InkwellKit, TOOLBAR_POSITIONS, type EditorComponents, type ToolbarPosition } from '../src'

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
  Checkbox: ({ checked, disabled, onChange }) => <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />,
}

const SAMPLE = `# Welcome

Type **markdown**, \`inline code\` and the marks hide when you move away. Try \`/\` for commands, \`@\` to mention a note, or \`:today\` for the date.

> [!TIP]
> Alerts render in place.

- [ ] A task
- [x] A finished one

| Plan | Price |
| ---- | ----: |
| Free |     0 |

\`\`\`bash
pnpm add inkwellkit
\`\`\`

\`\`\`chart
{
  "type": "bar",
  "title": "Weekly sales",
  "labels": ["Mon", "Tue", "Wed", "Thu", "Fri"],
  "datasets": [
    { "label": "Online", "data": [12, 19, 15, 22, 28] },
    { "label": "In store", "data": [8, 11, 9, 14, 17] }
  ]
}
\`\`\`

See [[Roadmap]] or https://example.com.
`

const NOTES = [
  { id: 'roadmap', title: 'Roadmap' },
  { id: 'meeting', title: 'Meeting notes' },
]

function App() {
  const [value, setValue] = useState(SAMPLE)
  const [mode, setMode] = useState<'live' | 'source'>('live')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [readOnly, setReadOnly] = useState(false)
  const [ownComponents, setOwnComponents] = useState(false)
  const [opened, setOpened] = useState('')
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
        <span data-testid="status" className="ml-auto text-sm text-muted-foreground">
          {value.length} characters {opened}
        </span>
        <Button variant="outline" size="sm" onClick={() => setValue(SAMPLE)}>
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
          value={value}
          onChange={setValue}
          mode={mode}
          readOnly={readOnly}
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
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
