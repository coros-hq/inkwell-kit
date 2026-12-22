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
