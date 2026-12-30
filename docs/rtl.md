# Right-to-left languages

InkwellKit edits Arabic, Persian, Urdu and Hebrew, alone or mixed with English. English-only documents render exactly as they did before.

## The `dir` prop

```tsx
<InkwellKit dir="auto" />   // default
<InkwellKit dir="rtl" />    // force right to left
<InkwellKit dir="ltr" />    // force left to right
```

| Value | What happens |
| --- | --- |
| `'auto'` (default) | The editor inherits the CSS `direction` of the element around it, and every line takes the direction of its first letter |
| `'ltr'`, `'rtl'` | One direction for the whole editor. It sets `dir` on the editor's root, so the toolbar, menus and dialogs follow too |

Anything else is treated as `'auto'`. The prop can change while the editor is open; the caret and undo history are kept.

## How auto mode works

- **Whole editor.** With no `dir` attribute on the editor, it inherits the direction of its parent. Put `dir="rtl"` on `<html>` or any wrapper (or set `direction: rtl`) and the toolbar, popovers and layout mirror.
- **Per line.** Each line gets `dir="rtl"` or `dir="ltr"` from its first letter, after skipping markdown marks (`>`, `-`, `1.`, `[x]`, `#`). `- [x] مهمة` is right to left even though `x` is a Latin letter. A line without letters (empty, or only digits) inherits from the editor. CodeMirror reads the line direction back, so the caret, Home/End, arrow keys and selection follow what is on screen.
- **Block widgets.** Pipe tables and data tables pick their direction from their first text, so a table that starts in Arabic mirrors its columns. Charts do the same for their title and legend. The plot area keeps its left to right axes.

The first letter decides, as in a chat app: a line that starts with English stays left to right even if the rest is Arabic. Use `dir="rtl"` for a fully right-to-left document.

## What stays left to right

Inside right-to-left text these keep their order, so they are never scrambled:

| Content | How |
| --- | --- |
| Code blocks | Their lines are always `dir="ltr"`, in `auto` and forced modes |
| Inline code, URLs, file names, inline math `$x^2$` | A `bidiIsolate` mark with `unicode-bidi: isolate; direction: ltr`, exposed through CodeMirror's `bidiIsolatedRanges` so cursor movement matches the display |
| Rendered math (KaTeX) | `dir="ltr"` on the widget |

We used `bidiIsolatedRanges` for inline runs because the editor has to know the visual order for the caret; plain CSS `unicode-bidi` would draw the right text but move the caret wrongly. Isolates are only added to lines that contain right-to-left letters, so English documents get no extra markup.

## Layout

The stylesheet uses logical properties (`padding-inline`, `inset-inline-end`, `border-inline-start`, `text-align: start | end`). In right-to-left: list markers, task checkboxes and the quote bar are on the right, table columns run from the right, numeric columns align to the end, and the Copy button, chart actions and resize handles sit on the left of their blocks. Icons that point at a direction (the date picker's month arrows) mirror. The data table's "Move left" and "Move right" stay about the screen: in a right-to-left table "Move left" moves the column later in the order.

Intentional exceptions that stay physical: the toolbar's `left` and `right` positions, GFM column alignment in pipe tables (`:---`, `---:` are specified as left and right), and chart tooltip placement (screen coordinates).

## Custom components

Your components render inside the editor's root, so they inherit the direction. To keep it that way:

- Use logical CSS in them (`margin-inline-start`, `text-align: start`), not `left` and `right`.
- A component that renders in a portal, outside the editor (a dialog or popover from your design system), does not inherit it. Set `dir` on its content from the `dir` you gave the editor, or read it from the page.
- The `Dialog` slot's content and the chart builder's `ink-scope` wrapper get the editor's resolved direction as a `dir` attribute. For a popover from a UI library, check how that library takes a direction (most have a `dir` prop or provider).
- Mirror directional icons with `transform: scaleX(-1)` under `:dir(rtl)`; the built-in `ink-flip` class does this.

## Labels

`dir` handles layout, not text. A draft Urdu label pack translates the toolbar, menus and dialogs:

```tsx
import ur from 'inkwellkit/locales/ur'
<InkwellKit lang="ur" dir="rtl" labels={ur} />
```

**It is a draft and needs native review.** It was not written or checked by a native speaker, and its exported
`NEEDS_NATIVE_REVIEW` constant says so. It is a separate entry point, so an app that does not import it pays nothing.

## Theming and fonts

Direction changes nothing in the theme tokens. Fonts are your choice: the default `--ink-font` is the system stack, which draws Arabic and Persian on every major OS and Urdu in the platform's Naskh style. For a specific look, set `--ink-font` (the editor's font) and `--ink-font-mono` (code):

```css
/* Arabic and Persian */
.inkwellkit-root { --ink-font: 'Vazirmatn', 'Noto Naskh Arabic', system-ui, sans-serif; }
/* Urdu in Nastaliq */
.inkwellkit-root { --ink-font: 'Noto Nastaliq Urdu', 'Noto Naskh Arabic', system-ui, serif; --ink-line-height: 2.2; }
```

Nastaliq letterforms are tall and need a larger `--ink-line-height` than Latin text.

## Known limits

- The direction of a line is decided from its text, so the first letter of a line can flip it while you type (an empty line inherits until the first letter).
- Blockquote lines, list items and headings follow their own text, not their parent block, so a quote that mixes languages line by line may show the bar on different sides.
- Printing uses the same direction rules as the screen.
- The playground and `scripts/rtl-check.mjs` check layout in Chromium only. Real Arabic IME composition and physical RTL keyboards have not been tested automatically.
