/**
 * Puts text, and optionally HTML, on the clipboard in one write. Falls back to plain text, then to a hidden
 * textarea for pages that are not a secure context. Resolves to whether anything was copied.
 */
export async function writeClipboard(text: string, html?: string): Promise<boolean> {
  try {
    const item: Record<string, Blob> = { 'text/plain': new Blob([text], { type: 'text/plain' }) }
    if (html) item['text/html'] = new Blob([html], { type: 'text/html' })
    await navigator.clipboard.write([new ClipboardItem(item)])
    return true
  } catch { /* no ClipboardItem, no permission or an insecure page: try the next way */ }
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch { /* fall through */ }
  const area = document.createElement('textarea')
  const previous = document.activeElement as HTMLElement | null
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch { /* not allowed */ }
  area.remove()
  previous?.focus?.()
  return ok
}
