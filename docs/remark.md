## Showing tables and charts outside the editor

The editor saves data tables and charts as `table` and `chart` fenced blocks holding JSON. In any other markdown
renderer they show as that JSON. `inkwellkit/remark` is a [remark](https://github.com/remarkjs/remark) plugin that turns them
into a real `<table>` and an inline SVG. It does not load the editor, React, CodeMirror, KaTeX or any CSS file, so it
runs on a server or at build time. It is about 10.7 kB, 4.2 kB gzipped.

```bash
npm install inkwellkit
```

The package lists `react` and `react-dom` as peer dependencies for the editor. The plugin does not import them.

### Plain unified

The plugin works on the markdown tree, so `remark-rehype` has to come after it:

```ts
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'
import remarkInkwellBlocks from 'inkwellkit/remark'

const html = String(
  await unified().use(remarkParse).use(remarkInkwellBlocks).use(remarkRehype).use(rehypeStringify).process(markdown),
)
```

It is also exported by name: `import { remarkInkwellBlocks } from 'inkwellkit/remark'`.

### react-markdown

```tsx
import Markdown from 'react-markdown'
import remarkInkwellBlocks from 'inkwellkit/remark'

<Markdown remarkPlugins={[remarkInkwellBlocks]}>{markdown}</Markdown>
```

`react-markdown` needs nothing else. If you add `rehype-sanitize` after the plugin, its default schema removes the
charts (the `figure`, `svg` and `style` they use) and keeps the tables.

### MDX

```js
import { compile } from '@mdx-js/mdx'
import remarkInkwellBlocks from 'inkwellkit/remark'

await compile(file, { remarkPlugins: [remarkInkwellBlocks] })
```

The same option works in `@mdx-js/rollup`, which takes the compile options.

### Astro

From Astro 7 the Markdown processor is no longer remark by default. Install `@astrojs/markdown-remark` and choose
`unified()`:

```js
// astro.config.mjs
import { defineConfig } from 'astro/config'
import { unified } from '@astrojs/markdown-remark'
import remarkInkwellBlocks from 'inkwellkit/remark'

export default defineConfig({
  markdown: { processor: unified({ remarkPlugins: [remarkInkwellBlocks] }) },
})
```

Before Astro 7, use `markdown: { remarkPlugins: [remarkInkwellBlocks] }`. That option still works in 7, but is
deprecated. These snippets come from Astro's documentation; they were not run here. Docusaurus is not covered.

### What each block becomes

A block is only changed when its opening line is exactly `table` or `chart` (any case, backticks or tildes), as in the
editor. It stays as a code block when:

- the JSON cannot be read, the chart type is unknown, `labels` or `datasets` are empty, or a value is not a number;
- a table has no columns;
- it is inside a quote, or inside another fence (there it is text);
- there are other words after the language, such as ```` ```table title ````.

The plugin never throws.

**`table`** becomes a `<table>`, read the same way as the editor's Copy as Markdown button, so the two agree:

| Column | Shown as |
| --- | --- |
| text | as is, line breaks as `<br>` |
| number | the stored number, right-aligned, not formatted |
| select | the option's label, or nothing when the option is gone |
| checkbox | `☑` or `☐` |
| date, url | as stored, as plain text (a url is not made a link) |
| empty or missing | nothing |

A title becomes a bold paragraph above the table. A column with no name is called *Untitled*. The **Sum row is left
out**: the spec does not store it, and a reader can add the column up. A table with no rows is a header only.

**`chart`** becomes a `<figure>` holding the title (`<figcaption>`), an SVG for `bar`, `line`, `area`, `pie` or `donut`,
and a legend when there is more than one entry. Bar, line and area draw the first eight series and pie and donut the
first dataset, as in the editor. The SVG has `role="img"` and an `aria-label` made of the title and the data, for
example `Bar chart: Signups. 2026: Jan 40, Feb 65, Mar 52.` (the first twelve values of each series). Each bar, point
and slice also has a `<title>`, which browsers show on hover.

Text from the JSON (title, labels, series names, cells) is only ever written as text or as a quoted attribute value, so
the serializer escapes it. Numbers are read with `Number` and must be finite. Nothing from the JSON reaches a tag name,
a class or a style.

### Theming

Colours come from the same variables as the editor, each with its light-theme value as a fallback:

```css
:root {
  --ink-chart-1: #2a78d6; /* … up to --ink-chart-8 */
  --ink-muted-foreground: #6b6b76; /* axis text, defaults to the surrounding text colour */
  --ink-border: #e5e5ea; /* grid lines */
  --ink-background: #fff; /* the ring between slices and points */
}
@media (prefers-color-scheme: dark) {
  :root { --ink-chart-1: #3987e5; }
}
```

Without them the fallbacks apply: no dark palette is picked on its own. The sizes and spacing are inline `style`
attributes, so a strict `style-src` Content Security Policy blocks them. Override them from your own CSS with
`!important`, or use the classes `inkwell-chart`, `inkwell-chart-title` and `inkwell-chart-legend` as hooks.

### Not supported

- Other chart types, axis titles and value labels on bars.
- Editing, hover tooltips beyond the native ones, and "Show data".
- Numbers formatted for a locale: the plugin always uses `en-US`, so the same text comes out on a server and in a browser.
- Translated text: "Series 1", "Untitled" and the text alternative are in English.
- Blocks inside a quote, and tables with no columns.
- Turning the tree back into markdown: the chart node is for rendering only.
