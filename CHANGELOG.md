# Changelog

## 0.7.0 - 2026-12-30

### Added

- Keyboard navigation in data tables: Tab goes from the end of a row to the start of the next, and Enter saves a text,
  number or URL cell without leaving it. See `docs/data-tables.md`.
- Keyboard and screen reader support for the default color, position, column and option menus: menu roles, focus moved
  into the menu, arrow keys, Home, End and type-ahead. See `docs/editing.md`.
- Arrow keys, Home, End and Page Up/Down in the default calendar, which is now a grid of rows and cells with one day in
  the Tab order.
- `inkwellkit/locales/ur`: Urdu label pack. **Draft, it needs native review.** See `docs/rtl.md`.

### Changed

- Enter and Escape in a data table's text, number and URL cells now keep focus in the cell instead of leaving it.
- If your CSS targets `aria-pressed` on a menu button or a calendar day: the button now has `aria-expanded`, and the
  selected day has `data-selected`.

### Fixed

- Saving any data table edit rebuilt the table and dropped focus to the page.
- Escape in a data table cell saved the typed text instead of reverting it.
- Creating a select option did not set it on the cell.
- The print copies of data table cells and titles showed on screen, so each value appeared twice.
- README links to a recipes page that did not exist.
- The `zh` and `ja` label packs left the alert submenu descriptions in English.

## 0.6.0 - 2026-12-22

### Added

- Chinese and Japanese support (`docs/cjk.md`).
  - `lang` prop. It is set on the root and on the editable content; without it the page's `lang` is inherited. It picks
    CJK font stacks (`:lang(zh)`, `zh-Hant`/`zh-TW`/`zh-HK`, `ja`) and, for `zh` and `ja`, strict line breaking.
  - CJK fallbacks after the Latin families in `--ink-font` and `--ink-font-mono`, with `--ink-font-cjk` to override only
    that part.
  - Sorting a text column uses the document's language (pinyin for `zh-Hans`, strokes for `zh-Hant`, kana order for
    `ja`). English order is unchanged.
  - `@` mentions and `:` abbreviations accept Han and kana (`@项目`, `:今天`).
  - `inkwellkit/locales/zh` and `inkwellkit/locales/ja`: draft label packs. **Drafts, they need native review.**
  - `pnpm cjk-check`: layout, line breaking, emulated IME composition, cursor and print checks in Chromium.
    Fixtures in `test/cjk/`, and Chinese and Japanese samples in the playground.
- Right-to-left support. A new `dir` prop (`'auto'` by default, `'ltr'`, `'rtl'`). In `auto` the editor follows the
  direction of the element it sits in and each line takes the direction of its first letter, so Arabic, Persian, Urdu
  and Hebrew lines mix with English ones. `'ltr'` and `'rtl'` force one direction. Code blocks, inline code, math, URLs
  and file names stay left to right inside right-to-left text. Lists, task checkboxes, quotes, tables, data tables and
  the toolbar mirror, and the caret and arrow keys follow the visual order. The stylesheet now uses logical properties,
  and English documents render exactly as before. The toolbar's `left` and `right` positions stay physical. See
  `docs/rtl.md`.
- `inkwellkit/remark`: a remark plugin (default and named export `remarkInkwellBlocks`) that turns ```table blocks into
  a real table and ```chart blocks into an inline SVG with a title, a legend and a text alternative, for react-markdown,
  MDX, Astro and plain unified. A block it cannot read, or one in a quote or another fence, stays a code block. It
  imports no React, CodeMirror, KaTeX or CSS (about 10.7 kB, 4.2 kB gzipped), and uses the editor's `--ink-chart-1..8`
  colours with fallbacks. The Sum row is not shown. See `docs/remark.md`.

### Fixed

- Bold, italic and strikethrough next to full-width punctuation: `**「こんにちは」**です`, `これは**「重要」**です` and
  `他说：**“你好”**然后走了` rendered as plain text. The editor's parser now follows the markdown-cjk-friendly amendment
  to CommonMark's flanking rules. It only changes runs that touch a CJK character; English parses as before.
- The `/`, `@`, `[[` and `:` menus opened on pinyin letters under IME composition, and Enter that confirmed a candidate
  could accept a menu entry. They wait until the composition ends (not on Android, where keyboards compose all typing).
- Enter that confirmed an IME candidate in a data table cell, title or column name committed the field and took focus
  away; Escape that cancelled a composition reverted it. Both are ignored while composing.

## 0.5.0 - 2026-12-15

### Added

- Rich paste. Text copied from Word, Google Docs, Notion and web pages is converted from the clipboard's
  `text/html` to markdown: headings, paragraphs, bold, italic, strikethrough, inline code, code blocks, links
  (`http`, `https`, `mailto`), images (`http`, `https`), quotes, rules, nested and numbered lists, task lists and
  tables (as pipe tables). It is inserted in one undo step. Plain text, files, code, a URL pasted over a selection,
  Ctrl/Cmd+Shift+V and HTML over 2 MB all keep their old behaviour.
- `richPaste` feature switch, on by default.
- Printing and saving to PDF. The whole document prints however long it is, in light high-contrast colours
  whatever the theme, without the toolbar, menus, caret, selection or data table controls. Headings are kept with the
  text after them; images, math blocks, charts, alerts and quotes are not split; tables break between rows and repeat
  their header; code blocks do not split after their first line or before their last. Data tables print as wrapped
  text. In live mode the line with the caret no longer prints as raw markdown. The editor sets no `@page` margins.
- `ref.print()` waits for images to load and opens the print dialog.
- `test/print/` and `pnpm print-check`: print the fixtures to PDF in Chromium and check them with poppler.
- A "Copy as Markdown" button on data tables, also in a read-only editor. It writes a GFM pipe table as `text/plain` and a
  real `<table>` as `text/html` in one clipboard write, falling back to `writeText` and then to `execCommand`. Number
  columns are right-aligned, select cells copy their label, checkboxes copy as ☑ and ☐, pipes are escaped and line
  breaks become `<br>`. The Sum row is not copied.
- `dataTableToMarkdown(source)` returns that table for a ```table block's JSON, or an empty string when it cannot be read.
  `toPortableMarkdown(doc)` returns a document with every ```table block replaced by its table and nothing else changed.
- The label `dtCopyMarkdown`. The button's "Copied!" text is the existing `copied` label.
- `pnpm copy-table-check` clicks the button in Chromium and reads both clipboard formats back.

### Fixed

- In live preview, the backslash of an escape such as `\$` is hidden when the caret is elsewhere, so `\$5` shows as `$5`.
- Tables, charts and other blocks far below the viewport were drawn as source until the next edit, because the
  decorations were not rebuilt when the background parse finished.
- KaTeX is loaded as soon as the document contains a formula, not when the first one scrolls into view.

## 0.4.1 - 2026-12-14

### Changed

- Only the package version changed in Git (from git history, unverified).

## 0.4.0 - 2026-12-14

### Added

- KaTeX math, typed data tables and a themed date picker with a replaceable `DatePicker` slot.

### Changed

- Reduced the editor bundle size.

## 0.3.1 - 2026-12-08

### Added

- Homepage, repository and issue tracker links in the package metadata.

### Changed

- Updated the README.

## 0.3.0 - 2026-12-07

### Added

- Images, video, audio and file attachments with upload progress and URL resolution.

## 0.2.0 - 2026-12-07

### Added

- Custom UI components through the editor's `components` prop.
