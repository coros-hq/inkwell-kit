## Data tables

A `table` fenced block holds typed columns and rows as JSON and shows as an editable table (`/datatable` adds one).
Outside the editor that block is only JSON. To show it as a table in react-markdown, MDX or Astro, use the
[remark plugin](remark.md). Each table also has a **Copy as Markdown** button next to its source button. It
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
