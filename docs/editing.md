## Slash commands

Type `/` at the start of a line. To add your own:

```tsx
<InkwellKit
  slashCommands={(defaults) => [
    ...defaults,
    { name: 'sign', label: 'Signature', run: 'Best regards,\n' },
  ]}
/>
```

`run` is the text to insert, or a function `(view, from, to) => void` that edits the
document itself. Optional fields: `detail`, `cursor`, `icon`, `boost`.

## Links and mentions

```tsx
<InkwellKit
  links={{
    search: async (query) => [{ id: 'roadmap', title: 'Roadmap' }],
    open: (target) => console.log(target), // { type: 'note', id } or { type: 'wiki', target }
    openExternal: (url) => window.open(url, '_blank', 'noopener'),
  }}
/>
```

`search` supplies suggestions for `@` and `[[`. `openExternal` defaults to a new tab.

## Abbreviations and shortcuts

`:today`, `:tomorrow`, `:nextweek`, `:nextmonth` and `:now` expand as you type. Add your
own with `abbreviations={{ sig: 'Best regards' }}`, which expands from `:sig`.

| Keys (`Mod` is Cmd on macOS, Ctrl elsewhere) | Action |
|---|---|
| `Mod+B`, `Mod+I`, `Mod+U` | Bold, italic, underline |
| `Mod+K` | Add or edit a link |
| `Mod+Shift+S` | Strikethrough |
| `Tab`, `Shift+Tab` | Indent or outdent a list item |
| `Mod+D` | Select the next occurrence |
| `Mod+click` or `Alt+click` | Add a cursor |
| `Alt+Shift+drag` | Rectangular selection |

In the color and position menus, **Enter**, **Space** or the arrow pointing toward the menu opens it. The arrows,
**Home**, **End** and typing move between items, and **Escape** or **Tab** closes it. If you replace `Menu` or
`MenuItem`, the keyboard behavior is your component's.

Inside a data table, Tab, Enter and Escape work on cells: see [Data tables](data-tables.md#keyboard).
