<p align="center">
  <img src="docs/media/logo.svg" alt="InkwellKit logo" width="96" height="96">
</p>

# InkwellKit

A live-preview markdown editor for React.

[![npm version](https://img.shields.io/npm/v/inkwellkit)](https://www.npmjs.com/package/inkwellkit)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

In a Vite production build the editor adds about 232 kB gzipped on top of React, mostly CodeMirror.

[Live demo](https://coros-hq.github.io/inkwell-kit/) · [Playground source](playground/) · [GitHub repository](https://github.com/coros-hq/inkwell-kit) · [Report an issue](https://github.com/coros-hq/inkwell-kit/issues)

<!--[![The InkwellKit website: "Markdown that reads like the page", above a sample document in the editor](docs/media/website.png)](https://coros-hq.github.io/inkwell-kit/)
-->

![Typing Markdown in the editor: formatting, an alert, a task list, math, a table and a code block render as you go, then source mode shows the plain Markdown](docs/media/demo.gif)

## Features

Markdown marks hide when you move away from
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
import { useState } from "react";
import { InkwellKit } from "inkwellkit";
import "inkwellkit/style.css";

export function Notes() {
  const [value, setValue] = useState("# Hello");
  return (
    <div style={{ height: 500 }}>
      <InkwellKit value={value} onChange={setValue} />
    </div>
  );
}
```

The editor fills its parent, so **give the parent a height**. Saving is up to you.

The bundle is marked `'use client'`. Server rendering outputs the toolbar and an empty
editing area; the content appears in the browser.

## Props

| Prop                               | Type                                              | Description                                                        |
| ---------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------ |
| `value`                            | `string`                                          | Markdown, for a controlled editor                                  |
| `defaultValue`                     | `string`                                          | Starting markdown, for an uncontrolled editor                      |
| `onChange`                         | `(value: string) => void`                         | Fires for user edits only, not for changes to `value`              |
| `mode`                             | `'live' \| 'source'`                              | `'live'` is the default                                            |
| `theme`                            | `'auto' \| 'light' \| 'dark' \| { mode, tokens }` | `'auto'` is the default. See [Theming](#theming)                   |
| `readOnly`                         | `boolean`                                         | Blocks editing and hides the toolbar                               |
| `placeholder`                      | `string`                                          | Shown while empty                                                  |
| `toolbar`                          | `boolean \| ToolbarItem[] \| (api) => ReactNode`  | `true` by default. See [Toolbar](docs/toolbar.md)                  |
| `components`                       | `Partial<EditorComponents>`                       | See [Your own components](docs/components.md)                      |
| `features`                         | `Partial<Features>`                               | See [Turning features off](#turning-features-off)                  |
| `labels`                           | `Partial<Labels>`                                 | See [Labels](#labels)                                              |
| `toolbarPosition`                  | `ToolbarPosition`                                 | Controlled toolbar position                                        |
| `defaultToolbarPosition`           | `ToolbarPosition`                                 | `'floating'` by default                                            |
| `onToolbarPositionChange`          | `(position) => void`                              | The user moved the toolbar                                         |
| `media`                            | `MediaOptions`                                    | See [Images and files](docs/media.md)                              |
| `links`                            | `LinkAdapter`                                     | See [Links and mentions](docs/editing.md#links-and-mentions)       |
| `slashCommands`                    | `SlashCommand[] \| (defaults) => SlashCommand[]`  | See [Slash commands](docs/editing.md#slash-commands)               |
| `abbreviations`                    | `Record<string, string>`                          | Extra text expansions                                              |
| `abbreviationTrigger`              | `string`                                          | `':'` by default                                                   |
| `extensions`                       | `Extension[]`                                     | Extra CodeMirror extensions. Keep the array stable between renders |
| `className`, `style`, `aria-label` |                                                   | Applied to the editor                                              |

A `ref` gives you `focus()`, `getValue()`, `insert(text)`, `run(command)`, `print()`, `getState()`,
`subscribe(listener)` and the CodeMirror `view`.

## Turning features off

```tsx
<InkwellKit features={{ charts: false, wikilinks: false }} />
```

The switches are `charts`, `math`, `dataTables`, `tables`, `alerts`, `highlights`, `wikilinks`, `media` and `richPaste`. A feature that
is off shows as plain markdown and leaves the toolbar and slash menu.

## Labels

Replace any text the editor shows. `DEFAULT_LABELS` lists every key.

```tsx
<InkwellKit
  labels={{
    bold: "Gras",
    copy: "Copier",
    dtCopyMarkdown: "Copier en Markdown",
    slash: { todo: { label: "Tâche" } },
  }}
/>
```

## Guides

- [Toolbar](docs/toolbar.md) and [Your own components](docs/components.md)
- [Data tables and Copy as Markdown](docs/data-tables.md)
- [Charts](docs/charts.md)
- [Showing tables and charts outside the editor](docs/remark.md) (a remark plugin)
- [Images and files](docs/media.md)
- [Slash commands, links, mentions, abbreviations and shortcuts](docs/editing.md)

## Theming

The editor takes on the look of the app around it, with no configuration.

Tailwind and shadcn are not required.

To set something yourself, use CSS or `theme.tokens`. Either one wins over what was detected.

[Theme variables, overrides and detection limits](docs/theming.md)

## Printing

Printing the page (Ctrl/Cmd+P, `window.print()`) or saving it as a PDF prints the document: light, high-contrast
output whatever the theme, and none of the editor around it (toolbar, menus, popovers, caret, selection, data table
controls).

[Printing setup and limits](docs/printing.md)

## Bundle size

Syntax grammars for code blocks load separately when needed. If the editor is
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
pnpm build:playground
pnpm typecheck
pnpm test
pnpm build
```

[Release instructions](docs/releasing.md)

## License

[MIT](https://github.com/coros-hq/inkwell-kit/blob/HEAD/LICENSE). Menu icons are from [Lucide](https://lucide.dev) (ISC).
