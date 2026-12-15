# Changelog

## Unreleased

### Added

- A "Copy as Markdown" button on data tables, also in a read-only editor. It writes a GFM pipe table as `text/plain` and a
  real `<table>` as `text/html` in one clipboard write, falling back to `writeText` and then to `execCommand`. Number
  columns are right-aligned, select cells copy their label, checkboxes copy as ☑ and ☐, pipes are escaped and line
  breaks become `<br>`. The Sum row is not copied.
- `dataTableToMarkdown(source)` returns that table for a ```table block's JSON, or an empty string when it cannot be read.
  `toPortableMarkdown(doc)` returns a document with every ```table block replaced by its table and nothing else changed.
- The label `dtCopyMarkdown`. The button's "Copied!" text is the existing `copied` label.
- `pnpm copy-table-check` clicks the button in Chromium and reads both clipboard formats back.
