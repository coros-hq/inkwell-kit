## Theming

The editor takes on the look of the app around it, with no configuration:

- background, text color and font from the element it sits in
- light or dark mode from those colors, updating when your app switches
- link color as the accent, if your app styles links
- shadcn/ui variables (`--background`, `--primary`, `--border`, `--radius`, `--chart-1` …),
  on Tailwind v4 or v3, when both `--background` and `--foreground` are defined

Without any of these it uses a neutral theme based on shadcn/ui. Tailwind and shadcn are
not required.

To set something yourself, use CSS or `theme.tokens`. Either one wins over what was detected.

```css
.inkwellkit-root {
  --ink-accent: var(--brand-600);
  --ink-radius: 4px;
}
```

```tsx
<InkwellKit theme={{ tokens: { accent: '#7c3aed', 'font-size': '16px' } }} />
```

Variables, each prefixed with `--ink-`:

| Group | Names |
|---|---|
| Surfaces and text | `background`, `foreground`, `muted`, `muted-foreground`, `surface`, `popover`, `popover-foreground`, `hover` |
| Lines and accents | `border`, `input`, `ring`, `accent`, `primary-foreground`, `destructive`, `radius` |
| Typography and layout | `font`, `font-mono`, `font-size`, `line-height`, `max-width`, `padding` |
| Charts | `chart-1` to `chart-8` |
| Code syntax | `code-kw`, `code-str`, `code-cmt`, `code-num`, `code-fn`, `code-meta`, `code-type`, `code-op` |

`theme="light"` or `theme="dark"` forces a mode. If that is the opposite of your page, the
neutral colors are used.

### What is not detected

- Corner radius and accent in design systems with their own variable names, such as
  Material UI, Mantine or Chakra. Set `--ink-radius` and `--ink-accent`.
- Backgrounds made with a gradient or an image.
- Theme changes that alter no attribute above the editor and add no style to `<head>`.

Detection runs in the browser after mount.
