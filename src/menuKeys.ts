import type { KeyboardEvent } from 'react'

// Keyboard behavior shared by the editor's menus: arrows, Home, End and type-ahead.

export const menuItems = (menu: HTMLElement) =>
  [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"], button, a[href]')].filter((el) => !el.matches(':disabled'))

/** One item at a time is in the tab order. */
export function setCurrentItem(items: HTMLElement[], current: HTMLElement | undefined) {
  for (const item of items) item.tabIndex = item === current ? 0 : -1
}

const typed = new WeakMap<HTMLElement, { text: string; at: number }>()

const nameOf = (el: HTMLElement) => (el.getAttribute('aria-label') || el.textContent || '').trim().toLocaleLowerCase()

export function onMenuKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return
  const menu = event.currentTarget
  const items = menuItems(menu)
  const at = items.indexOf(event.target as HTMLElement)
  if (at < 0) return
  const { key } = event
  const forward = getComputedStyle(menu).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight'
  let next: number | undefined
  if (key === 'ArrowDown' || key === forward) next = (at + 1) % items.length
  else if (key === 'ArrowUp' || key === 'ArrowLeft' || key === 'ArrowRight') next = (at - 1 + items.length) % items.length
  else if (key === 'Home') next = 0
  else if (key === 'End') next = items.length - 1
  else {
    if (key.length !== 1) return
    const last = typed.get(menu)
    const before = last && event.timeStamp - last.at < 500 ? last.text : ''
    // A space on its own presses the item; inside a word it is part of the search.
    if (key === ' ' && !before) return
    const text = before + key.toLocaleLowerCase()
    typed.set(menu, { text, at: event.timeStamp })
    // The same letter again cycles through the items that start with it.
    const repeated = [...text].every((c) => c === text[0])
    const query = repeated ? text[0] : text
    const from = repeated ? at + 1 : at
    next = items.map((_, i) => (from + i) % items.length).find((i) => nameOf(items[i]).startsWith(query))
  }
  // Keeps the toolbar around the menu from moving focus as well.
  event.preventDefault()
  event.stopPropagation()
  if (next === undefined) return
  setCurrentItem(items, items[next])
  items[next].focus()
}
