# Changelog

## Unreleased

### Added

- Printing and saving to PDF. The whole document prints however long it is, in light high-contrast colours
  whatever the theme, without the toolbar, menus, caret, selection or data table controls. Headings are kept with the
  text after them; images, math blocks, charts, alerts and quotes are not split; tables break between rows and repeat
  their header; code blocks do not split after their first line or before their last. Data tables print as wrapped
  text. In live mode the line with the caret no longer prints as raw markdown. The editor sets no `@page` margins.
- `ref.print()` waits for images to load and opens the print dialog.
- `test/print/` and `pnpm print-check`: print the fixtures to PDF in Chromium and check them with poppler.

### Fixed

- Tables, charts and other blocks far below the viewport were drawn as source until the next edit, because the
  decorations were not rebuilt when the background parse finished.
- KaTeX is loaded as soon as the document contains a formula, not when the first one scrolls into view.
