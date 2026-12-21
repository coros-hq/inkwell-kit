## Toolbar

The toolbar floats at the bottom by default. Its `…` menu moves it to the top, bottom,
left or right edge. A docked toolbar takes its own space instead of covering text.

`ToolbarPosition` is `'floating' | 'top' | 'bottom' | 'left' | 'right'`. The editor does
not store the user's choice, so save it yourself:

```tsx
const [position, setPosition] = useState<ToolbarPosition>(
  () => (localStorage.getItem('toolbar') as ToolbarPosition) ?? 'floating',
)

<InkwellKit
  toolbarPosition={position}
  onToolbarPositionChange={(next) => {
    setPosition(next)
    localStorage.setItem('toolbar', next)
  }}
/>
```

### Choosing buttons

```tsx
<InkwellKit
  toolbar={[
    'bold', 'italic', '|', 'heading1', 'bulletList', 'chart', '|',
    { label: 'Insert date', icon: <CalendarIcon />, onClick: (view) => view.dispatch(view.state.replaceSelection(new Date().toDateString())) },
  ]}
/>
```

Built-in names are `bold`, `italic`, `underline`, `strikethrough`, `code`, `heading1`,
`heading2`, `heading3`, `bulletList`, `numberedList`, `todoList`, `quote`, `table`,
`codeBlock`, `dataTable`, `chart`, `link`, `image`, `file`, `undo`, `redo`, `highlight`, `textColor`, `bulletColor` and
`position`. `'|'` is a divider. `DEFAULT_TOOLBAR` is the default list.

### Building your own toolbar

Pass a function. Your toolbar still floats and docks.

```tsx
<InkwellKit
  toolbar={({ run, state, vertical }) => (
    <MyBar vertical={vertical}>
      <MyToggle on={state.active.bold} onClick={() => run('bold')}>Bold</MyToggle>
      <MyButton disabled={!state.canUndo} onClick={() => run('undo')}>Undo</MyButton>
    </MyBar>
  )}
/>
```

For controls placed anywhere else on the page:

```tsx
const editor = useRef<InkwellKitHandle>(null)
const { active } = useEditorState(editor)

<button aria-pressed={active.bold} onClick={() => editor.current?.run('bold')}>Bold</button>
<InkwellKit ref={editor} toolbar={false} />
```

## Right-to-left

The toolbar follows the editor's `dir` (see [Right-to-left languages](rtl.md)): in a right-to-left page the buttons run from the right, and in a horizontal toolbar the arrow keys move in the direction you see, so Left goes to the next button.

`toolbarPosition` values are physical screen sides and do not flip. `'left'` is the left edge of the screen in both directions, and a menu opens on the side facing the editor, so the floating toolbar, the docked bar and its menus stay where you put them. If you want the bar on the reading-start side, pick the position from your own `dir`:

```tsx
<InkwellKit dir={dir} defaultToolbarPosition={dir === 'rtl' ? 'right' : 'left'} />
```

A custom `toolbar` function renders inside the editor's root, so it inherits the direction. Use logical CSS (`margin-inline-start`, `text-align: start`) in it.
