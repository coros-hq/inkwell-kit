## Your own components

Replace any part of the editor's interface with your design system's components. They
render inside your React tree, so your theme, translation and router providers work.

| Slot | Used for |
|---|---|
| `Button`, `Separator` | Toolbar, chart and dialog buttons |
| `Menu`, `MenuItem` | Color and toolbar position menus |
| `Dialog`, `Input`, `SegmentedControl` | Chart builder |
| `SlashMenu` | The `/`, `@` and `:` suggestions |
| `Checkbox` | Task list boxes |
| `CodeBlockActions` | Buttons on a code block |
| `DatePicker` | The date cell of a data table. Props: `value` (`yyyy-mm-dd` or empty), `onChange`, `disabled`, `label`. Plug in shadcn's Calendar and Popover here |
| `Chart` | Chart drawing, for example with your chart library |
| `Media`, `FileCard` | Images, video, audio and file attachments |
| `UploadPlaceholder` | Shown while files upload |

Each slot's props are exported (`ButtonProps`, `MenuProps` and so on). Tables are not a
slot yet. An example with shadcn/ui (Radix):

```tsx
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import type { EditorComponents } from 'inkwellkit'

// Define this outside your component, so the editor's parts are not remounted on each render.
const components: Partial<EditorComponents> = {
  Button: ({ label, icon, children, variant, pressed, disabled, onClick, onMouseDown }) => (
    <Button
      type="button"
      variant={variant === 'primary' ? 'default' : variant}
      size={children ? 'sm' : 'icon'}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      onMouseDown={onMouseDown}
    >
      {icon}
      {children}
    </Button>
  ),
  Menu: ({ label, icon, open, onOpenChange, side, children }) => (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={label}>{icon}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side}>{children}</DropdownMenuContent>
    </DropdownMenu>
  ),
  MenuItem: ({ label, swatch, onSelect }) => (
    <DropdownMenuItem aria-label={label} onSelect={onSelect}>
      {swatch ? <span className="size-4 rounded-full" style={{ background: swatch }} /> : label}
    </DropdownMenuItem>
  ),
}

<InkwellKit components={components} />
```

Things to get right:

- `Button` needs `type="button"`, and should pass on `onMouseDown`, which keeps the text selection.
- `Dialog` is open for as long as it is mounted. Call `onClose` when the user dismisses it.
- `SlashMenu` only draws the list. The editor handles filtering and the keyboard; highlight
  `selectedIndex` and call `onSelect`. `<MenuIcon name={item.icon} />` draws the built-in icons.
