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
