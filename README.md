<p align="center">
  <img src="docs/media/logo.svg" alt="InkwellKit logo" width="96" height="96">
</p>

# InkwellKit

**A live-preview markdown editor for React. It reads like a finished document, and your data stays plain markdown.**

[![npm version](https://img.shields.io/npm/v/inkwellkit)](https://www.npmjs.com/package/inkwellkit)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[Live demo](https://coros-hq.github.io/inkwell-kit/) · [Guides](#guides) · [Playground source](playground/) · [Report an issue](https://github.com/coros-hq/inkwell-kit/issues)

![Typing Markdown in the editor: formatting, an alert, a task list, math, a table and a code block render as you go, then source mode shows the plain Markdown](docs/media/demo.gif)

```bash
npm install inkwellkit
```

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

That is a working editor: toolbar, slash commands, tables, math, charts, rich paste and printing, in your app's colors.

## Why InkwellKit

- **Markdown in, markdown out.** `value` and `onChange` are a string. The editor edits that text directly (it is built on CodeMirror), so there is no separate document model to convert back, and source mode always shows exactly what you will store.
- **It looks like your app.** Colors, font and light or dark mode are picked up from the page around it, including shadcn/ui variables. Tailwind and shadcn are not required.
- **Every part can be replaced.** Swap the buttons, menus and dialogs for your design system's, or build the whole toolbar yourself.
- **More than headings and bold.** Typed data tables with sums, charts, KaTeX math, alerts, task lists, `[[wikilinks]]`, `@` mentions, media uploads and clean PDF printing are built in. Each can be switched off.
- **Chinese and Japanese work like English.** Bold and italic next to 「」“” and full-width punctuation, CJK fonts by `lang`, correct line breaking, and IME-safe menus. See [the guide](docs/cjk.md).
- **Right-to-left ready.** Arabic, Persian, Urdu and Hebrew edit correctly alone or mixed with English: each line takes its own direction, and code, math and URLs stay left to right. See [docs/rtl.md](docs/rtl.md).
- **Paste works.** Text copied from Word, Google Docs, Notion or a web page arrives as markdown, with its headings, lists, links and tables.

Extracted from the [Inkwell](https://github.com/coros-hq/inkwell) notes app, where it is used every day.

## Is it the right editor for you?

| Approach                                   | Examples               | What to expect                                                                                               |
| ------------------------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------ |
| Source editor with a preview beside it     | `@uiw/react-md-editor` | You type markdown and read the result in a second pane                                                       |
| WYSIWYG editor with its own document model | MDXEditor, Milkdown    | Formatting appears as you type; markdown is parsed into the model and written back out                       |
| **Live preview over the markdown itself**  | **InkwellKit**         | One pane that reads like a document; marks reappear under the caret; the stored text is the markdown you see |

The first two rows follow [Strapi's comparison of React markdown editors](https://strapi.io/blog/top-5-markdown-editors-for-react).

**Pick InkwellKit when** you store markdown (notes, wikis, CMS fields, comments, docs) and want people to edit it without seeing the syntax.

**Look elsewhere when** you need reading and split views, image resizing, Mermaid diagrams, tabs or vim mode. They are not included.

One thing to know: data tables and charts are saved as fenced JSON blocks inside the markdown. They render as real tables and charts in the editor, and `toPortableMarkdown()` turns tables into pipe tables for places that do not know the format.

## What you can build with it

- A notes or knowledge-base app with wikilinks and mentions (see [Links and mentions](docs/editing.md#links-and-mentions))
- A CMS or admin field that editors can write long content in
- Docs, specs and runbooks that print cleanly to PDF
- Comment and ticket editors that accept pasted content from other tools

The [guides](#guides) cover data tables, charts, images and files, theming and more.

## Features

Markdown marks hide when you move away from them, so the text reads like a finished document while staying plain markdown.

- Live preview and source modes
- Tables, task lists, code blocks with syntax highlighting, alerts, highlights
- Math written as LaTeX (`$x^2$`, `$$…$$`, ```math fences), drawn with KaTeX
- Data tables with typed columns, select tags, sorting and sums, stored as a ```table block
- Charts written as markdown (bar, line, area, pie and donut), with a visual chart builder
- Formatting toolbar that users can float or dock to any side
- Menus, data tables and the date picker work from the keyboard, with screen reader roles ([keys](docs/editing.md))
- Images, video, audio and files, added by button, paste or drag and drop
- Rich paste from Word, Google Docs, Notion and web pages (Ctrl/Cmd+Shift+V pastes plain text)
- Slash commands, `@` mentions, `[[wikilinks]]` and text abbreviations
- Takes on your app's colors, font and light or dark mode
- Prints and saves to PDF cleanly: real page breaks, no heading left at the foot of a page, no editor chrome
- Lets you swap in your own buttons, menus and dialogs, or build the whole toolbar yourself

It works in web apps and in Electron or Tauri desktop apps.

## Install

```bash
npm install inkwellkit
```

Requires React 18.2 or newer. The package is ES modules only and needs a bundler such as Vite or webpack that can import CSS.

## Quick start

The editor fills its parent, so **give the parent a height**. Saving is up to you: `onChange` gives you the markdown, and it fires for user edits only, not when you change `value`.

The bundle is marked `'use client'`, so it can be imported from a client component in Next.js and other server-rendering frameworks. Server rendering outputs the toolbar and an empty editing area; the content appears in the browser.

## Props

| Prop                               | Type                                              | Description                                                                                        |
| ---------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `value`                            | `string`                                          | Markdown, for a controlled editor                                                                  |
| `defaultValue`                     | `string`                                          | Starting markdown, for an uncontrolled editor                                                      |
| `onChange`                         | `(value: string) => void`                         | Fires for user edits only, not for changes to `value`                                              |
| `mode`                             | `'live' \| 'source'`                              | `'live'` is the default                                                                            |
| `theme`                            | `'auto' \| 'light' \| 'dark' \| { mode, tokens }` | `'auto'` is the default. See [Theming](#theming)                                                   |
| `dir`                              | `'auto' \| 'ltr' \| 'rtl'`                        | `'auto'` is the default. See [Right-to-left languages](docs/rtl.md)                                |
| `readOnly`                         | `boolean`                                         | Blocks editing and hides the toolbar                                                               |
| `placeholder`                      | `string`                                          | Shown while empty                                                                                  |
| `toolbar`                          | `boolean \| ToolbarItem[] \| (api) => ReactNode`  | `true` by default. See [Toolbar](docs/toolbar.md)                                                  |
| `components`                       | `Partial<EditorComponents>`                       | See [Your own components](docs/components.md)                                                      |
| `features`                         | `Partial<Features>`                               | See [Turning features off](#turning-features-off)                                                  |
| `labels`                           | `Partial<Labels>`                                 | See [Labels](#labels)                                                                              |
| `lang`                             | `string`                                          | BCP 47 tag such as `ja` or `zh-Hans`. Default: the page's. See [Chinese and Japanese](docs/cjk.md) |
| `toolbarPosition`                  | `ToolbarPosition`                                 | Controlled toolbar position                                                                        |
| `defaultToolbarPosition`           | `ToolbarPosition`                                 | `'floating'` by default                                                                            |
| `onToolbarPositionChange`          | `(position) => void`                              | The user moved the toolbar                                                                         |
| `media`                            | `MediaOptions`                                    | See [Images and files](docs/media.md)                                                              |
| `links`                            | `LinkAdapter`                                     | See [Links and mentions](docs/editing.md#links-and-mentions)                                       |
| `slashCommands`                    | `SlashCommand[] \| (defaults) => SlashCommand[]`  | See [Slash commands](docs/editing.md#slash-commands)                                               |
| `abbreviations`                    | `Record<string, string>`                          | Extra text expansions                                                                              |
| `abbreviationTrigger`              | `string`                                          | `':'` by default                                                                                   |
| `extensions`                       | `Extension[]`                                     | Extra CodeMirror extensions. Keep the array stable between renders                                 |
| `className`, `style`, `aria-label` |                                                   | Applied to the editor                                                                              |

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

Draft label packs for Simplified Chinese, Japanese and Urdu are included. **They need review by a native speaker.**

```tsx
import ur from "inkwellkit/locales/ur"; // or "inkwellkit/locales/zh", "inkwellkit/locales/ja"

<InkwellKit lang="ur" dir="rtl" labels={ur} />;
```

## Guides

- [Toolbar](docs/toolbar.md) and [Your own components](docs/components.md)
- [Data tables and Copy as Markdown](docs/data-tables.md)
- [Charts](docs/charts.md)
- [Showing tables and charts outside the editor](docs/remark.md) (a remark plugin)
- [Images and files](docs/media.md)
- [Slash commands, links, mentions, abbreviations and shortcuts](docs/editing.md)
- [Right-to-left languages](docs/rtl.md)
- [Theming](docs/theming.md) and [Printing](docs/printing.md)
- [Chinese and Japanese](docs/cjk.md): `lang`, fonts, line breaking, IME input, sorting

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

In a Vite production build the editor adds about 232 kB gzipped on top of React, mostly CodeMirror.

KaTeX and its styles load only when a document contains a formula, and syntax grammars for code blocks load separately when needed. If the editor is not on your first screen, load it with `React.lazy`.

## Not included

Reading and split views, resizing images, Mermaid diagrams,
tabs and vim mode.

## Contributing

Issues and pull requests are welcome. Clone the [repository](https://github.com/coros-hq/inkwell-kit) to run the playground:

```bash
git clone https://github.com/coros-hq/inkwell-kit.git
cd inkwell-kit
pnpm install
pnpm dev          # playground
pnpm build:playground
pnpm typecheck
pnpm test
pnpm build
pnpm size         # bundle budgets, after pnpm build
```

[Release instructions](docs/releasing.md) · [Changelog](CHANGELOG.md)

## License

[MIT](https://github.com/coros-hq/inkwell-kit/blob/HEAD/LICENSE). Menu icons are from [Lucide](https://lucide.dev) (ISC).
