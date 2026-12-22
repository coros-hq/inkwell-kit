## Chinese and Japanese

InkwellKit edits, renders, prints and takes IME input for Simplified Chinese, Traditional Chinese and Japanese.
These languages run left to right, have no spaces between words, use full-width punctuation and are typed through an
input method editor (IME). Plain English documents look and behave exactly as before.

```tsx
<InkwellKit lang="ja" value={text} onChange={setText} />
```

`pnpm cjk-check` checks all of this in Chromium. The sections below say what it covers and what you have to check by
hand.

### Bold, italic and strikethrough next to full-width punctuation

CommonMark decides whether `**` can open or close emphasis from the characters on both sides, and it counts `「 」 、 。
“ ” （ ）` as punctuation. Next to punctuation, a mark only works when there is a space or more punctuation on the other
side. CJK text has no spaces, so these produced plain text:

```md
**「こんにちは」**です
これは**「重要」**です
他说：**“你好”**然后走了
```

The editor's parser now follows the amendment from [markdown-cjk-friendly](https://github.com/tats-u/markdown-cjk-friendly)
(proposed in [commonmark-spec#650](https://github.com/commonmark/commonmark-spec/issues/650); Markdig and GitLab ship the
same rule):

- a CJK punctuation character does not count as punctuation when deciding if a run can open or close, and
- a CJK character on the far side of the run stands in for the space.

**Why this and not something else.** The alternatives were to ask authors to put spaces or zero-width spaces around the
marks (not how anyone types), to rewrite the text before parsing (offsets and undo would no longer match the document),
or to invent a local rule. The amendment is a small, documented change to the flanking rules that other tools already
implement, so a document means the same here as in a renderer that follows it.

**English is unchanged.** The extension (`src/cjkEmphasis.ts`) runs only when a CJK character touches the run and the
new rule gives a different answer than CommonMark. In every other case the built-in parser handles it. Unit tests
compare the flanking result for ASCII and Latin neighbours with CommonMark's, and parse `**bold**text`,
`snake_case_words`, `2*3*4`, `a * b * c` and emphasis next to English punctuation both ways.

Applies to `*`, `**` and `~~`. Not covered:

- `_` and `__`. Underscore emphasis inside a word is not how CJK text is marked up. Use `*`.
- Hangul. Korean uses spaces between words and is out of scope.

**Outside the editor.** The editor's own table cells accept the same marks. A page that renders the saved markdown with
react-markdown, MDX or `inkwellkit/remark` uses a different parser (micromark), which has the CommonMark behaviour. Add
[`remark-cjk-friendly`](https://www.npmjs.com/package/remark-cjk-friendly) (and `remark-cjk-friendly-gfm-strikethrough`
for `~~`) there so the page matches the editor.

### Language: `lang`

`lang` is a BCP 47 tag (`zh-Hans`, `zh-Hant`, `zh-TW`, `ja`, ...). It is set on the editor's root element and on the
editable content, so the browser, screen readers and some input methods know the language. Without it the editor
inherits `lang` from the page, so `<html lang="ja">` works too. Without either, nothing is added and the browser picks.

It matters because the same Han character has a different shape in Chinese, Japanese and Korean. A Japanese document
shown with a Chinese font looks subtly wrong (compare 直 or 骨, and the position of `。` and `、`).

### Fonts

The default stack puts the Latin families first, so English text is never affected, and then a CJK list chosen by
`:lang()`:

| `lang`                                | Fonts, in order                                                                                                  |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `zh`, `zh-Hans`, `zh-CN`              | PingFang SC (macOS), Hiragino Sans GB (macOS), Microsoft YaHei (Windows), Noto Sans CJK SC, Source Han Sans SC, WenQuanYi Micro Hei (Linux) |
| `zh-Hant`, `zh-TW`, `zh-HK`, `zh-MO`  | PingFang TC, Hiragino Sans TC, Microsoft JhengHei, Noto Sans CJK TC, Source Han Sans TC                          |
| `ja`                                  | Hiragino Sans, Hiragino Kaku Gothic ProN (macOS), Yu Gothic, Yu Gothic UI, Meiryo (Windows), Noto Sans CJK JP, Source Han Sans JP |
| anything else, or none                | the browser's own fallback, which follows the system language                                                    |

How the names were checked: the macOS names were confirmed on a macOS install with `fc-list` and `system_profiler`.
The Windows names are the ones Microsoft ships with the system, the Linux names are the family names of
`fonts-noto-cjk` and Adobe's Source Han Sans; neither was checked on a real Windows or Linux machine here. A name that
is missing is skipped, so a wrong one costs nothing.

The same list is appended to the code font, so CJK characters in code blocks come from a CJK font of the right language.

**Override** with `--ink-font` for everything, or `--ink-font-cjk` for only the CJK part:

```css
.inkwellkit-root { --ink-font: 'Inter', 'Noto Serif JP', serif; }
.inkwellkit-root { --ink-font-cjk: 'LXGW WenKai', sans-serif; }       /* applied after the Latin fonts */
```

or `<InkwellKit theme={{ tokens: { font: "'Inter', 'Noto Serif JP', serif" } }} />`. A web font needs its own
`@font-face`; subset CJK web fonts are large, so most apps rely on the system fonts.

### Line breaking

For `zh` and `ja` the editor sets (in `src/styles.css`, with the reasons next to them):

- `line-break: strict`. No line starts with a closing bracket or `。 、 ，` (every level forbids this), and strict also
  forbids starting a line with small kana (`ゃ ゅ ょ っ`) or `ー`, which looser levels allow.
- `word-break: normal`. Lines break between any two CJK characters, as there are no spaces, and Latin words stay whole.
  `keep-all` would stop CJK from wrapping; `break-all` would split English words.
- `overflow-wrap: anywhere` on table and chart-table cells (CodeMirror already uses it for lines), so a long URL or ID
  never pushes a cell wider than the table.
- Japanese also gets `word-break: auto-phrase`, which breaks at phrase boundaries. Chromium 119+ only; other engines
  ignore it and break between any two characters.

Paragraphs, list items, quotes, headings, pipe tables and the chart's "Show data" table are covered by the check:
nothing overflows at 900 px and 360 px wide, and no line starts or ends with a character that must not.

Data table cells are single-line inputs on screen, as they are for English: long text scrolls inside the cell instead of
wrapping. They print wrapped.

### IME input

CodeMirror handles composition itself. Live preview hides marks and replaces text with widgets, which can interfere, so
this was tested (see below) in bold, italic, strikethrough, headings, quotes, lists, task items, a pipe table cell, next
to hidden marks, on lines with math, a link and a wikilink, and in a data table cell. Text was never lost, duplicated
or reordered in any of them.

What was fixed:

- **Triggers wait for the composition.** While an IME has text under composition the letters are in the document
  (`/ni`, `@ro`), so they looked like a slash command, a mention or an abbreviation, and Enter, which confirms the
  candidate, could accept a menu entry. The `/`, `@`, `[[` and `:` menus do not open during a composition, a menu that
  was already open closes when one starts, and the instant `:today` replacement ignores composed text. Menus work again
  as soon as the composition ends, so typing `/` then a few letters on a plain keyboard is unchanged.
  Android is the exception: Android keyboards compose ordinary typing, so a composition says nothing about an IME there
  and the menus are not held back.
- **Enter and Escape in data table fields.** Enter that confirms a candidate used to commit the cell and take focus away,
  and Escape that cancels a composition reverted the cell. They are ignored while composing.
- **`@` and `:` accept CJK.** `@项目` and `:今天` (an `abbreviations` key written in Chinese or Japanese) find their match.
  Before, only `A-Za-z0-9_` continued the query.

**Full-width triggers** (`／`, `＠`, `：`) are not triggers. In Japanese and Chinese IMEs they are ordinary punctuation
people type in prose, and opening a menu on them would be wrong more often than right. A host that wants one can set
`abbreviationTrigger="："`; the slash and mention triggers are fixed. Slash commands also filter by their English name
(`/heading`), not by their translated label.

### Cursor and selection

CodeMirror treats an unbroken run of Han or kana as one word. Measured in Chromium:

- Alt+Arrow (macOS) or Ctrl+Arrow moves across a whole run, `日本語の文章です`, and stops at punctuation, a space or an
  English word. It does not stop between dictionary words the way macOS or Windows text fields do.
- Double-click selects the same run.
- Mod+D selects that run, and again adds the next occurrence of it.

This is coarse but not broken: nothing is skipped or split mid-character, and it matches what CodeMirror does in other
editors. Dictionary-based movement would need `Intl.Segmenter` in the word-movement commands; it is not done here.

### Data tables

Sorting a text column uses `Intl.Collator` (numeric, base sensitivity), not plain string comparison, and it takes the
editor's language (`lang`, or the page's):

| `lang`      | Order                                                        |
| ----------- | ------------------------------------------------------------ |
| `zh-Hans`   | pinyin: 陈 李 刘 王 张 赵                                      |
| `zh-Hant`   | stroke count: 王 刘 张 李 陈 赵                                |
| `ja`        | kana in gojūon order: あ アリス い カ ん (kanji are not sorted by reading; the browser has no readings) |
| none, `en`  | unchanged                                                    |

English ordering is the same under every one of these languages (tested), so the change only shows on non-Latin text and
on mixed columns. In a mixed column under `zh`, Han sorts before Latin, as in the Chinese collation. Without a `lang`,
the runtime's default locale is used, as before.

Search and filter work on CJK text (the select-option search uses `includes`, which has no word boundaries to get
wrong). It does not fold full-width Latin (`ＡＢＣ`) to ASCII.

### Code blocks

Full-width characters are not exactly two columns wide in most monospace fonts, so CJK text in a code block does not line
up with the ASCII above it. This is a property of the fonts. It is documented, not fixed.

### Printing

Printing a CJK document to PDF was checked for the Simplified Chinese, Traditional Chinese and Japanese fixtures (`pnpm cjk-check print`): every heading, table
cell, code line and data table row is present, no replacement characters appear, and CJK fonts are embedded.

### Not supported

- Vertical writing (tategaki, `writing-mode: vertical-rl`).
- Ruby and furigana.
- Korean.

### Labels

`labels` replaces the editor's own text. Draft packs for Simplified Chinese and Japanese are in
`inkwellkit/locales/zh` and `inkwellkit/locales/ja`:

```tsx
import zh from 'inkwellkit/locales/zh'
<InkwellKit lang="zh-Hans" labels={zh} />
```

**These are drafts and need native review.** They were not written or checked by native speakers. Each file, its
exported `NEEDS_NATIVE_REVIEW` constant and the pull request say so. They are separate entry points, so an app that does
not import one pays nothing for it. A Traditional Chinese pack is not included.

### What to check by hand

Automation cannot reproduce these:

- **Real IME input** on macOS (Pinyin, Zhuyin, Japanese Romaji and Kana), Windows (Microsoft Pinyin, Microsoft IME), iOS
  and Android, and Linux (fcitx5, ibus). The tests use Chromium's own composition events, which match the browser side
  but not an IME's candidate window, its Enter and Space handling, or Safari and Firefox ordering of events.
  - Type `这是**重点**` and `**「こんにちは」**です`, confirming each with Enter and with Space.
  - Compose at the start, middle and end of a bold word, in a list item, in a table cell and in a data table cell.
  - Type `/`, `@`, `[[` and `:` first and then compose; and compose first, then type them.
- **Safari and Firefox** composition. Only Chromium was run.
- **Windows font rendering** (YaHei, JhengHei, Yu Gothic, ClearType) and Linux without `fonts-noto-cjk`.
- **Mobile**, where touch selection and IMEs behave differently.
