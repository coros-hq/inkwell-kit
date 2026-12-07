# inkwell-editor

A live-preview markdown editor for React. Markdown marks hide when you move away from
them, so the text reads like a finished document while staying plain markdown.

- Live preview and source modes
- Tables, task lists, code blocks with syntax highlighting, alerts, highlights
- Charts written as markdown, with a visual chart builder
- Formatting toolbar that users can float or dock to any side
- Slash commands, `@` mentions, `[[wikilinks]]` and text abbreviations
- Takes on your app's colors, font and light or dark mode

It works in web apps and in Electron or Tauri desktop apps. Extracted from the Inkwell app.

## Install

```sh
npm install inkwell-editor
```

Requires React 18.2 or newer. The package is ES modules only and needs a bundler such as
Vite or webpack that can import CSS.

## Quick start

```tsx
import { useState } from 'react'
import { InkwellEditor } from 'inkwell-editor'
import 'inkwell-editor/style.css'

export function Notes() {
  const [value, setValue] = useState('# Hello')
  return (
    <div style={{ height: 500 }}>
      <InkwellEditor value={value} onChange={setValue} />
    </div>
  )
}
```

The editor fills its parent, so **give the parent a height**. Saving is up to you.

The bundle is marked `'use client'`. Server rendering outputs the toolbar and an empty
editing area; the content appears in the browser.

## Props

| Prop | Type | Description |
|---|---|---|
| `value` | `string` | Markdown, for a controlled editor |
| `defaultValue` | `string` | Starting markdown, for an uncontrolled editor |
| `onChange` | `(value: string) => void` | Fires for user edits only, not for changes to `value` |
| `mode` | `'live' \| 'source'` | `'live'` is the default |
| `theme` | `'auto' \| 'light' \| 'dark' \| { mode, tokens }` | `'auto'` is the default. See [Theming](#theming) |
| `readOnly` | `boolean` | Blocks editing and hides the toolbar |
| `placeholder` | `string` | Shown while empty |
| `toolbar` | `boolean` | `true` by default |
| `toolbarPosition` | `ToolbarPosition` | Controlled toolbar position |
| `defaultToolbarPosition` | `ToolbarPosition` | `'floating'` by default |
| `onToolbarPositionChange` | `(position) => void` | The user moved the toolbar |
| `links` | `LinkAdapter` | See [Links and mentions](#links-and-mentions) |
| `slashCommands` | `SlashCommand[] \| (defaults) => SlashCommand[]` | See [Slash commands](#slash-commands) |
| `abbreviations` | `Record<string, string>` | Extra text expansions |
| `abbreviationTrigger` | `string` | `':'` by default |
| `extensions` | `Extension[]` | Extra CodeMirror extensions. Keep the array stable between renders |
| `className`, `style`, `aria-label` | | Applied to the editor |

A `ref` gives you `focus()`, `getValue()`, `insert(text)` and the CodeMirror `view`.

## Toolbar

The toolbar floats at the bottom by default. Its `…` menu moves it to the top, bottom,
left or right edge. A docked toolbar takes its own space instead of covering text.

`ToolbarPosition` is `'floating' | 'top' | 'bottom' | 'left' | 'right'`. The editor does
not store the user's choice, so save it yourself:

```tsx
const [position, setPosition] = useState<ToolbarPosition>(
  () => (localStorage.getItem('toolbar') as ToolbarPosition) ?? 'floating',
)

<InkwellEditor
  toolbarPosition={position}
  onToolbarPositionChange={(next) => {
    setPosition(next)
    localStorage.setItem('toolbar', next)
  }}
/>
```

## Charts

A `chart` fenced block renders as a chart in live mode:

````md
```chart
{
  "type": "bar",
  "title": "Signups",
  "labels": ["Jan", "Feb", "Mar"],
  "datasets": [{ "label": "2026", "data": [40, 65, 52] }]
}
```
````

`type` is `bar`, `line`, `area`, `pie` or `donut`. Pie and donut charts use the first
dataset only. Bar, line and area charts show up to eight series.

Type `/chart` or use the toolbar to build one in a dialog. Hover a chart to edit it in the
dialog or as source.

## Slash commands

Type `/` at the start of a line. To add your own:

```tsx
<InkwellEditor
  slashCommands={(defaults) => [
    ...defaults,
    { name: 'sign', label: 'Signature', run: 'Best regards,\n' },
  ]}
/>
```

`run` is the text to insert, or a function `(view, from, to) => void` that edits the
document itself. Optional fields: `detail`, `cursor`, `icon`, `boost`.

## Links and mentions

```tsx
<InkwellEditor
  links={{
    search: async (query) => [{ id: 'roadmap', title: 'Roadmap' }],
    open: (target) => console.log(target), // { type: 'note', id } or { type: 'wiki', target }
    openExternal: (url) => window.open(url, '_blank', 'noopener'),
  }}
/>
```

`search` supplies suggestions for `@` and `[[`. `openExternal` defaults to a new tab.

## Abbreviations and shortcuts

`:today`, `:tomorrow`, `:nextweek`, `:nextmonth` and `:now` expand as you type. Add your
own with `abbreviations={{ sig: 'Best regards' }}`, which expands from `:sig`.

| Keys (`Mod` is Cmd on macOS, Ctrl elsewhere) | Action |
|---|---|
| `Mod+B`, `Mod+I`, `Mod+U` | Bold, italic, underline |
| `Mod+Shift+S` | Strikethrough |
| `Tab`, `Shift+Tab` | Indent or outdent a list item |
| `Mod+D` | Select the next occurrence |
| `Mod+click` or `Alt+click` | Add a cursor |
| `Alt+Shift+drag` | Rectangular selection |

## Theming

The editor takes on the look of the app around it, with no configuration:

- background, text color and font from the element it sits in
- light or dark mode from those colors, updating when your app switches
- link color as the accent, if your app styles links
- shadcn/ui variables (`--background`, `--primary`, `--border`, `--radius`, `--chart-1` …),
  on Tailwind v4 or v3, when both `--background` and `--foreground` are defined

Without any of these it uses a neutral theme based on shadcn/ui. Tailwind and shadcn are
not required.

To set something yourself, use CSS or `theme.tokens`. Either one wins over what was detected.

```css
.inkwell-root {
  --ink-accent: var(--brand-600);
  --ink-radius: 4px;
}
```

```tsx
<InkwellEditor theme={{ tokens: { accent: '#7c3aed', 'font-size': '16px' } }} />
```

Variables, each prefixed with `--ink-`:

| Group | Names |
|---|---|
| Surfaces and text | `background`, `foreground`, `muted`, `muted-foreground`, `surface`, `popover`, `popover-foreground`, `hover` |
| Lines and accents | `border`, `input`, `ring`, `accent`, `primary-foreground`, `destructive`, `radius` |
| Typography and layout | `font`, `font-mono`, `font-size`, `line-height`, `max-width`, `padding` |
| Charts | `chart-1` to `chart-8` |
| Code syntax | `code-kw`, `code-str`, `code-cmt`, `code-num`, `code-fn`, `code-meta`, `code-type`, `code-op` |

`theme="light"` or `theme="dark"` forces a mode. If that is the opposite of your page, the
neutral colors are used.

### What is not detected

- Corner radius and accent in design systems with their own variable names, such as
  Material UI, Mantine or Chakra. Set `--ink-radius` and `--ink-accent`.
- Backgrounds made with a gradient or an image.
- Theme changes that alter no attribute above the editor and add no style to `<head>`.

Detection runs in the browser after mount.

## Size

In a Vite production build the editor adds about 220 kB gzipped on top of React, mostly
CodeMirror. Syntax grammars for code blocks load separately when needed. If the editor is
not on your first screen, load it with `React.lazy`.

## Not included

Reading and split views, image and file attachments, math, Mermaid diagrams, data tables,
tabs and vim mode.

## Develop

```sh
pnpm install
pnpm dev          # playground
pnpm typecheck
pnpm test
pnpm build
```

To release, set the version in `package.json` and run `pnpm publish`. It runs the
typecheck, tests and build first.

## License

MIT. Menu icons are from [Lucide](https://lucide.dev) (ISC).
