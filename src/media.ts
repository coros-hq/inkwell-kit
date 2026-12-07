// What a `![alt](url)` points to, and which addresses may be loaded.

export type MediaKind = 'image' | 'video' | 'audio' | 'file'

export interface UploadResult {
  /** Written into the document. */
  url: string
  /** Defaults to the file's own name. */
  name?: string
}

export interface MediaOptions {
  /**
   * Stores a file and says where it went. Without it, files cannot be added.
   * Call `onProgress` with 0 to 1 as the file goes, to show a percentage.
   */
  upload?: (file: File, onProgress: (fraction: number) => void) => Promise<UploadResult>
  /** Turns an address from the document into one the browser can load, e.g. a signed URL. */
  resolveUrl?: (url: string) => string | Promise<string>
  /** An upload failed, or its place in the document was replaced. */
  onError?: (error: unknown, file: File) => void
}

const EXTENSIONS: [MediaKind, RegExp][] = [
  ['image', /\.(apng|avif|bmp|gif|ico|jpe?g|png|svg|webp)$/i],
  ['video', /\.(m4v|mov|mp4|ogv|webm)$/i],
  ['audio', /\.(aac|flac|m4a|mp3|oga|ogg|opus|wav)$/i],
  ['file', /\.(7z|apk|csv|dmg|docx?|epub|exe|gz|json|key|md|numbers|odp|ods|odt|pages|pdf|pptx?|rar|rtf|tar|txt|xlsx?|xml|ya?ml|zip)$/i],
]

/** From the address, then the name. Addresses with no extension (many image hosts) count as images. */
export function mediaKind(url: string, alt = ''): MediaKind {
  const data = url.match(/^data:(image|video|audio)\//i)
  if (data) return data[1].toLowerCase() as MediaKind
  for (const text of [url.split(/[?#]/)[0], alt.trim()]) {
    const found = EXTENSIONS.find(([, pattern]) => pattern.test(text))
    if (found) return found[0]
  }
  return 'image'
}

// Browsers ignore these characters inside a scheme, so `java\tscript:` still runs.
const compact = (url: string) => url.replace(/[\u0000- ]/g, '')

const runsCode = (url: string) => /^(javascript|vbscript):/i.test(url) || (/^data:/i.test(url) && !/^data:image\//i.test(url))

/** `http`, `https`, `blob`, `data:image` and relative addresses. */
export function isSafeUrl(url: string): boolean {
  const text = compact(url)
  if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) return true
  return /^(https?|blob):/i.test(text) || /^data:image\//i.test(text)
}

/**
 * The address to load, or null if it must not be. An address the app produced
 * itself may use its own scheme (`asset:`, `app:`), but never one that runs code.
 */
export function allowedSource(original: string, resolved: string): string | null {
  if (resolved === original) return isSafeUrl(resolved) ? resolved : null
  return runsCode(compact(resolved)) ? null : resolved
}

export function mediaMarkdown(name: string, url: string): string {
  const alt = name.replace(/[[\]\\\n]/g, ' ').trim()
  // A space or bare parenthesis would end the address early.
  const address = url.replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')
  return `![${alt}](${address})`
}

/** What someone types as a link, made into an address. Null if it must not be used. */
export function linkUrl(input: string): string | null {
  const text = input.trim()
  if (runsCode(compact(text)) || /^data:/i.test(compact(text))) return null
  if (/^[^\s@/:]+@[^\s@/]+\.[a-z]{2,}$/i.test(text)) return `mailto:${text}`
  const address = /^[\w-]+(\.[\w-]+)*\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(text) ? `https://${text}` : text
  return address.replace(/\s/g, '%20').replace(/\(/g, '%28').replace(/\)/g, '%29')
}
