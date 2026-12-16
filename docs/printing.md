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
