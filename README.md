# InkwellKit

[GitHub repository](https://github.com/coros-hq/inkwell-kit) · [Report an issue](https://github.com/coros-hq/inkwell-kit/issues)

A live-preview markdown editor for React. Markdown marks hide when you move away from
them, so the text reads like a finished document while staying plain markdown.

- Live preview and source modes
- Tables, task lists, code blocks with syntax highlighting, alerts, highlights
- Math written as LaTeX (`$x^2$`, `$$…$$`, ```math fences), drawn with KaTeX
- Data tables with typed columns, select tags, sorting and sums, stored as a ```table block
- Charts written as markdown, with a visual chart builder
- Formatting toolbar that users can float or dock to any side
- Images, video, audio and files, added by button, paste or drag and drop
- Rich paste: text copied from Word, Google Docs, Notion or a web page keeps its headings, lists, links and tables as markdown (Ctrl/Cmd+Shift+V pastes plain text)
- Slash commands, `@` mentions, `[[wikilinks]]` and text abbreviations
- Takes on your app's colors, font and light or dark mode
- Prints and saves to PDF cleanly: real page breaks, no heading left at the foot of a page, no editor chrome
- Lets you swap in your own buttons, menus and dialogs, or build the whole toolbar yourself

It works in web apps and in Electron or Tauri desktop apps. Extracted from the Inkwell app.

## Install

```bash
npm install inkwellkit
```

Requires React 18.2 or newer. The package is ES modules only and needs a bundler such as
Vite or webpack that can import CSS.

## Quick start

```tsx
import { useState } from 'react'
import { InkwellKit } from 'inkwellkit'
import 'inkwellkit/style.css'

export function Notes() {
  const [value, setValue] = useState('# Hello')
  return (
    <div style={{ height: 500 }}>
      <InkwellKit value={value} onChange={setValue} />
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
| `toolbar` | `boolean \| ToolbarItem[] \| (api) => ReactNode` | `true` by default. See [Toolbar](#toolbar) |
| `components` | `Partial<EditorComponents>` | See [Your own components](#your-own-components) |
| `features` | `Partial<Features>` | See [Turning features off](#turning-features-off) |
| `labels` | `Partial<Labels>` | See [Labels](#labels) |
| `toolbarPosition` | `ToolbarPosition` | Controlled toolbar position |
| `defaultToolbarPosition` | `ToolbarPosition` | `'floating'` by default |
| `onToolbarPositionChange` | `(position) => void` | The user moved the toolbar |
| `media` | `MediaOptions` | See [Images and files](#images-and-files) |
| `links` | `LinkAdapter` | See [Links and mentions](#links-and-mentions) |
| `slashCommands` | `SlashCommand[] \| (defaults) => SlashCommand[]` | See [Slash commands](#slash-commands) |
| `abbreviations` | `Record<string, string>` | Extra text expansions |
| `abbreviationTrigger` | `string` | `':'` by default |
| `extensions` | `Extension[]` | Extra CodeMirror extensions. Keep the array stable between renders |
| `className`, `style`, `aria-label` | | Applied to the editor |

A `ref` gives you `focus()`, `getValue()`, `insert(text)`, `run(command)`, `print()`, `getState()`,
`subscribe(listener)` and the CodeMirror `view`.

## Toolbar

The toolbar floats at the bottom by default. Its `…` menu moves it to the top, bottom,
left or right edge. A docked toolbar takes its own space instead of covering text.

`ToolbarPosition` is `'floating' | 'top' | 'bottom' | 'left' | 'right'`. The editor does
not store the user's choice, so save it yourself:

```tsx
const [position, setPosition] = useState<ToolbarPosition>(
  () => (localStorage.getItem('toolbar') as ToolbarPosition) ?? 'floating',
)

<InkwellKit
  toolbarPosition={position}
  onToolbarPositionChange={(next) => {
    setPosition(next)
    localStorage.setItem('toolbar', next)
  }}
/>
```

### Choosing buttons

```tsx
<InkwellKit
  toolbar={[
    'bold', 'italic', '|', 'heading1', 'bulletList', 'chart', '|',
    { label: 'Insert date', icon: <CalendarIcon />, onClick: (view) => view.dispatch(view.state.replaceSelection(new Date().toDateString())) },
  ]}
/>
```

Built-in names are `bold`, `italic`, `underline`, `strikethrough`, `code`, `heading1`,
`heading2`, `heading3`, `bulletList`, `numberedList`, `todoList`, `quote`, `table`,
`codeBlock`, `dataTable`, `chart`, `link`, `image`, `file`, `undo`, `redo`, `highlight`, `textColor`, `bulletColor` and
`position`. `'|'` is a divider. `DEFAULT_TOOLBAR` is the default list.

### Building your own toolbar

Pass a function. Your toolbar still floats and docks.

```tsx
<InkwellKit
  toolbar={({ run, state, vertical }) => (
    <MyBar vertical={vertical}>
      <MyToggle on={state.active.bold} onClick={() => run('bold')}>Bold</MyToggle>
      <MyButton disabled={!state.canUndo} onClick={() => run('undo')}>Undo</MyButton>
    </MyBar>
  )}
/>
```

For controls placed anywhere else on the page:

```tsx
const editor = useRef<InkwellKitHandle>(null)
const { active } = useEditorState(editor)

<button aria-pressed={active.bold} onClick={() => editor.current?.run('bold')}>Bold</button>
<InkwellKit ref={editor} toolbar={false} />
```

## Your own components

Replace any part of the editor's interface with your design system's components. They
render inside your React tree, so your theme, translation and router providers work.

| Slot | Used for |
|---|---|
| `Button`, `Separator` | Toolbar, chart and dialog buttons |
| `Menu`, `MenuItem` | Color and toolbar position menus |
| `Dialog`, `Input`, `SegmentedControl` | Chart builder |
| `SlashMenu` | The `/`, `@` and `:` suggestions |
| `Checkbox` | Task list boxes |
| `CodeBlockActions` | Buttons on a code block |
| `DatePicker` | The date cell of a data table. Props: `value` (`yyyy-mm-dd` or empty), `onChange`, `disabled`, `label`. Plug in shadcn's Calendar and Popover here |
| `Chart` | Chart drawing, for example with your chart library |
| `Media`, `FileCard` | Images, video, audio and file attachments |
| `UploadPlaceholder` | Shown while files upload |

Each slot's props are exported (`ButtonProps`, `MenuProps` and so on). Tables are not a
slot yet. An example with shadcn/ui (Radix):

```tsx
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { EditorComponents } from 'inkwellkit'

// Define this outside your component, so the editor's parts are not remounted on each render.
const components: Partial<EditorComponents> = {
  Button: ({ label, icon, children, variant, pressed, disabled, onClick, onMouseDown }) => (
    <Button
      type="button"
      variant={variant === 'primary' ? 'default' : variant}
      size={children ? 'sm' : 'icon'}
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
  Menu: ({ label, icon, open, onOpenChange, side, children }) => (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={label}>{icon}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side}>{children}</DropdownMenuContent>
    </DropdownMenu>
  ),
  MenuItem: ({ label, swatch, onSelect }) => (
    <DropdownMenuItem aria-label={label} onSelect={onSelect}>
      {swatch ? <span className="size-4 rounded-full" style={{ background: swatch }} /> : label}
    </DropdownMenuItem>
  ),
}

<InkwellKit components={components} />
```

Things to get right:

- `Button` needs `type="button"`, and should pass on `onMouseDown`, which keeps the text selection.
- `Dialog` is open for as long as it is mounted. Call `onClose` when the user dismisses it.
- `SlashMenu` only draws the list. The editor handles filtering and the keyboard; highlight
  `selectedIndex` and call `onSelect`. `<MenuIcon name={item.icon} />` draws the built-in icons.

## Turning features off

```tsx
<InkwellKit features={{ charts: false, wikilinks: false }} />
```

The switches are `charts`, `math`, `dataTables`, `tables`, `alerts`, `highlights`, `wikilinks`, `media` and `richPaste`. A feature that
is off shows as plain markdown and leaves the toolbar and slash menu.

## Printing

Printing the page (Ctrl/Cmd+P, `window.print()`) or saving it as a PDF prints the document: light, high-contrast
output whatever the theme, and none of the editor around it (toolbar, menus, popovers, caret, selection, data table
controls).

- **The whole document prints**, however long. CodeMirror only keeps the lines near the screen in the page, so the
  editor renders every line when the browser announces a print (`beforeprint`).
- **Live mode prints what it shows**, with the markdown marks hidden. The caret is moved to a blank line for the
  duration of the print, so the line it was on does not print as raw markdown. It goes back afterwards.
- **Page breaks.** A heading stays with the text after it. Images, math blocks, charts, alerts and quotes are not split.
  Code blocks may split, but not after their first line or before their last. Tables break between rows and repeat
  their header row on every page. Paragraphs keep at least three lines on either page (see below).
- **Data tables** print as text: cells wrap instead of clipping, checkboxes keep their state and the sums stay.
- **Source mode** prints the raw markdown, in monospace, wrapped.

### What your app has to do

**Do not clip the editor.** Anything around `<InkwellKit>` with `overflow: hidden`, `overflow: auto` or a fixed
height cuts the document off at the end of the first page, and the editor cannot undo that from inside. In a print
stylesheet of your own, let the ancestors grow:

```css
@media print {
  .app-shell, .app-main { height: auto !important; overflow: visible !important; }
  .app-sidebar, .app-header { display: none; }   /* whatever else should not print */
}
```

**Set the page margins yourself.** The editor adds no `@page` rule, because margins are the app's call:

```css
@page { size: A4; margin: 18mm; }
```

**Prefer `ref.print()`** to `window.print()`. It renders the whole document, waits for images to load and then opens
the print dialog. The browser's own print command lays out the pages at once, so an image or formula that was never
on screen is not ready and prints as its alt text (or, for a formula, its source). KaTeX is loaded as soon as the
document contains a formula, so formulas are fine either way. Images are the one thing that needs `ref.print()`.

### Limits

- Tested in Chromium (print to PDF through Playwright). Firefox and Safari are not tested.
- Each source line is its own block in CodeMirror. `orphans` and `widows` therefore hold within one line of text
  (a paragraph written as one long line) but not between the lines of a paragraph that is hard-wrapped in the source.
- Tables written as raw pipes (source mode) print as text and cannot repeat a header.
- `==highlight==` marks print with their `==`, as they do on screen.
- Browsers that never send `afterprint` get the caret back after ten seconds.

## Labels

Replace any text the editor shows. `DEFAULT_LABELS` lists every key.

```tsx
<InkwellKit labels={{ bold: 'Gras', copy: 'Copier', dtCopyMarkdown: 'Copier en Markdown', slash: { todo: { label: 'Tâche' } } }} />
```

## Data tables

A `table` fenced block holds typed columns and rows as JSON and shows as an editable table (`/datatable` adds one).
Outside the editor that block is only JSON, so each table has a **Copy as Markdown** button next to its source button. It
puts two formats on the clipboard in one write:

- `text/plain`: a GitHub-flavoured pipe table, for a markdown field, an issue, a README or Slack.
- `text/html`: a real `<table>`, so Word, Google Docs and Notion paste a table.

The button also works in a read-only editor. It is hidden for a table with no columns. Where the async clipboard is not
available (a page that is not a secure context) it falls back to `writeText`, then to `document.execCommand('copy')`.

How cells are written:

| Column | Copied as |
| --- | --- |
| text | as is, with pipes escaped and line breaks written as `<br>` |
| number | the stored number, right-aligned (`---:`), not formatted for a locale |
| select | the option's label, or nothing when the option is gone |
| checkbox | `☑` or `☐` |
| date, url | as stored |
| empty or missing | nothing |

A title becomes a bold first line, then a blank line, then the table. A column with no name is called *Untitled*
(`labels.dtUntitledColumn`). The Sum row is **not** copied: it is worked out from the cells, so whoever pastes it can
work it out again. `$` is not escaped, so GitHub may read two dollar signs in a table as maths; put a backslash
before them if that matters.

The conversion is also available without the editor:

```ts
import { dataTableToMarkdown, toPortableMarkdown } from 'inkwellkit'

dataTableToMarkdown(jsonInsideTheFence) // the GFM table, or '' when the JSON cannot be read
toPortableMarkdown(documentText) // the document with every ```table block replaced by its table
```

`toPortableMarkdown` changes nothing else. A `table` block inside another fence is text there and stays as it is, and so
does a block inside a quote or one whose JSON cannot be read. Both take `{ untitledColumn }` for a translated header.

The button's text comes from `labels.dtCopyMarkdown` and `labels.copied`, and it is drawn with your `Button`
component if you replaced it.

## Charts

A `chart` fenced block renders as a chart in live mode:

````markdown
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

## Images and files

`![name](url)` shows as an image, video, audio player or file card, chosen by the
extension of the address or the name. The markdown shows while the caret is on it.

To let people add files, say where they go. The editor stores nothing itself.

```tsx
<InkwellKit
  media={{
    upload: (file, onProgress) =>
      new Promise((resolve, reject) => {
        const body = new FormData()
        body.append('file', file)
        // XMLHttpRequest, because `fetch` does not report upload progress.
        const request = new XMLHttpRequest()
        request.open('POST', '/api/upload')
        request.responseType = 'json'
        request.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total)
        request.onload = () =>
          request.status < 300 ? resolve({ url: request.response.url }) : reject(new Error('Upload failed'))
        request.onerror = () => reject(new Error('Upload failed'))
        request.send(body)
      }),
    onError: (error, file) => alert(`Could not add ${file.name}`),
  }}
/>
```

With `upload` set, files can be added from the toolbar, `/image`, `/file`, paste and drag
and drop. A placeholder shows while they upload and is never written into the markdown.

Call `onProgress` with a number from 0 to 1 to show a progress bar and percentage. Without
it, only a spinner shows. Files added together share one bar, weighted by their size. The
result can include `name`, which defaults to the file's name.

`resolveUrl` turns a stored address into one the browser can load, such as a signed URL.
It may return a promise.

```tsx
media={{ resolveUrl: (url) => (url.startsWith('attachment:') ? signedUrlFor(url) : url) }}
```

Only `http`, `https`, `blob`, `data:image` and relative addresses are loaded; others stay
as text. Addresses returned by `resolveUrl` may use your own scheme, such as `asset:`.
Check file type and size on your server: the editor accepts any file the user picks.

If one editor is reused for several documents, give it a `key` per document, so an upload
that is still running cannot land in the next one.

Files are not standard images in other markdown renderers, which will show a broken image
for `![report.pdf](url)`.

## Slash commands

Type `/` at the start of a line. To add your own:

```tsx
<InkwellKit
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
<InkwellKit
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
| `Mod+K` | Add or edit a link |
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
.inkwellkit-root {
  --ink-accent: var(--brand-600);
  --ink-radius: 4px;
}
```

```tsx
<InkwellKit theme={{ tokens: { accent: '#7c3aed', 'font-size': '16px' } }} />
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

In a Vite production build the editor adds about 232 kB gzipped on top of React, mostly
CodeMirror. Syntax grammars for code blocks load separately when needed. If the editor is
not on your first screen, load it with `React.lazy`.

## Not included

Reading and split views, resizing images, Mermaid diagrams,
tabs and vim mode.

## Develop

Clone the [repository](https://github.com/coros-hq/inkwell-kit) to run the playground and contribute:

```bash
git clone https://github.com/coros-hq/inkwell-kit.git
cd inkwell-kit
pnpm install
pnpm dev          # playground
pnpm typecheck
pnpm test
pnpm build
```

To release, set the version in `package.json` and run `pnpm publish`. It runs the
typecheck, tests and build first.

## License

[MIT](https://github.com/coros-hq/inkwell-kit/blob/HEAD/LICENSE). Menu icons are from [Lucide](https://lucide.dev) (ISC).
