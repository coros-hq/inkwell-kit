import { useEffect, useLayoutEffect, useState, type RefObject } from 'react'

// Makes the editor look like the app around it. What is found on the page is
// published as `--ink-auto-*`, which the `--ink-*` defaults read, so any
// `--ink-*` set by the host still wins.

export type Mode = 'light' | 'dark'

export interface HostStyles {
  /** A CSS variable as seen by the editor, or ''. */
  variable: (name: string) => string
  isColor: (value: string) => boolean
  /** 0 (black) to 1 (white). */
  lightness: (color: string) => number
  background: string
  foreground: string
  /** The app's link color, or '' if it doesn't style links. */
  link: string
  font: string
}

const SHADCN_COLORS = [
  'background', 'foreground', 'muted', 'muted-foreground', 'popover', 'popover-foreground', 'border', 'input',
  'ring', 'primary', 'primary-foreground', 'accent', 'destructive',
  ...Array.from({ length: 8 }, (_, i) => `chart-${i + 1}`),
]

/** shadcn on Tailwind v3 stores bare channels, e.g. `222 84% 5%`. */
const HSL_CHANNELS = /^[\d.]+(deg)?[\s,]+[\d.]+%[\s,]+[\d.]+%(\s*\/\s*[\d.]+%?)?$/

export function resolveHostTheme(host: HostStyles, forced?: Mode): { mode: Mode; vars: Record<string, string> } {
  const color = (name: string) => {
    const raw = host.variable(name)
    const value = HSL_CHANNELS.test(raw) ? `hsl(${raw})` : raw
    return value && host.isColor(value) ? value : ''
  }
  // Names like --accent and --muted are common and mean different things. Trust
  // them only when the app follows the shadcn pair of page colors.
  const shadcn = Boolean(color('background') && color('foreground'))
  const background = (shadcn && color('background')) || host.background
  const foreground = (shadcn && color('foreground')) || host.foreground
  const hostMode: Mode = host.lightness(background) < host.lightness(foreground) ? 'dark' : 'light'
  const mode = forced ?? hostMode

  const vars: Record<string, string> = { font: host.font, radius: host.variable('radius'), 'font-mono': host.variable('font-mono') }
  // Asked for the opposite of the page: its colors would not fit.
  if (mode === hostMode) {
    const mix = (percent: number) => `color-mix(in srgb, ${foreground} ${percent}%, ${background})`
    Object.assign(vars, {
      background,
      foreground,
      muted: mix(5),
      'muted-foreground': mix(62),
      popover: background,
      'popover-foreground': foreground,
      border: mix(13),
      input: mix(18),
      ring: mix(40),
      primary: host.link || foreground,
      'primary-foreground': background,
      accent: mix(7),
    })
    if (shadcn) {
      for (const name of SHADCN_COLORS) if (color(name)) vars[name] = color(name)
    }
  }
  return { mode, vars }
}

function readHostStyles(root: HTMLElement): HostStyles | null {
  // Server rendering and test DOMs cannot compute colors.
  if (typeof CSS === 'undefined' || !CSS.supports || typeof CanvasRenderingContext2D === 'undefined') return null
  const parent = root.parentElement
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!parent || !context) return null

  /** Any CSS color syntax to [r, g, b, alpha]. */
  const rgba = (value: string) => {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = value
    context.fillRect(0, 0, 1, 1)
    return context.getImageData(0, 0, 1, 1).data
  }
  const lightness = (value: string) => {
    const [r, g, b] = rgba(value)
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  }

  const style = getComputedStyle(parent)
  const own = getComputedStyle(root)
  let background = ''
  for (let el: HTMLElement | null = parent; el && !background; el = el.parentElement) {
    const value = getComputedStyle(el).backgroundColor
    if (rgba(value)[3] > 127) background = value
  }
  // Nothing painted: the browser's own canvas, which is dark when the text is light.
  background ||= lightness(style.color) > 0.5 ? '#121212' : '#ffffff'

  const probe = document.createElement('a')
  probe.href = '#'
  parent.appendChild(probe)
  const link = getComputedStyle(probe).color
  probe.remove()
  const browserBlue = ['rgb(0, 0, 238)', 'rgb(158, 158, 255)']

  const font = style.fontFamily
  return {
    variable: (name) => own.getPropertyValue(`--${name}`).trim(),
    isColor: (value) => CSS.supports('color', value),
    lightness,
    background,
    foreground: style.color,
    link: browserBlue.includes(link) ? '' : link,
    // An app that never set a font gets the browser's serif; keep our default then.
    font: /^"?Times( New Roman)?"?$/.test(font) ? '' : font,
  }
}

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/** Applies the host's look to `root` and returns the light or dark mode to use. */
export function useHostTheme(root: RefObject<HTMLElement | null>, forced?: Mode): Mode {
  const [mode, setMode] = useState<Mode>(forced ?? 'light')

  useIsomorphicLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const applied: string[] = []
    let frame = 0

    const apply = () => {
      frame = 0
      const host = readHostStyles(el)
      if (!host) return setMode(forced ?? 'light')
      const theme = resolveHostTheme(host, forced)
      for (const name of applied.splice(0)) el.style.removeProperty(name)
      for (const [name, value] of Object.entries(theme.vars)) {
        if (!value) continue
        el.style.setProperty(`--ink-auto-${name}`, value)
        applied.push(`--ink-auto-${name}`)
      }
      setMode(theme.mode)
    }
    const schedule = () => { frame ||= requestAnimationFrame(apply) }
    apply()

    // Theme switches show up as attribute changes above the editor or new styles in <head>.
    const observer = new MutationObserver(schedule)
    for (let node = el.parentElement; node; node = node.parentElement) {
      observer.observe(node, { attributes: true })
      node.addEventListener('transitionend', schedule)
    }
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    const system = window.matchMedia?.('(prefers-color-scheme: dark)')
    system?.addEventListener('change', schedule)
    window.addEventListener('load', schedule)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      for (let node = el.parentElement; node; node = node.parentElement) node.removeEventListener('transitionend', schedule)
      system?.removeEventListener('change', schedule)
      window.removeEventListener('load', schedule)
    }
  }, [forced])

  return forced ?? mode
}
