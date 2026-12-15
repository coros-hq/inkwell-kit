# Changelog

## Unreleased

### Added

- Rich paste. Text copied from Word, Google Docs, Notion and web pages is converted from the clipboard's
  `text/html` to markdown: headings, paragraphs, bold, italic, strikethrough, inline code, code blocks, links
  (`http`, `https`, `mailto`), images (`http`, `https`), quotes, rules, nested and numbered lists, task lists and
  tables (as pipe tables). It is inserted in one undo step. Plain text, files, code, a URL pasted over a selection,
  Ctrl/Cmd+Shift+V and HTML over 2 MB all keep their old behaviour.
- `richPaste` feature switch, on by default.

### Fixed

- In live preview, the backslash of an escape such as `\$` is hidden when the caret is elsewhere, so `\$5` shows as `$5`.
