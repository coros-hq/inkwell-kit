import { Annotation, StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view'
import { createElement, useSyncExternalStore } from 'react'
import { editorConfig } from './config.js'
import { resolveFeatures } from './features.js'
import { useEditorUI } from './components.js'
import { mediaMarkdown } from './media.js'
import { ReactWidget } from './portals.js'

/** Marks transactions that mirror the `value` prop. */
export const External = Annotation.define<boolean>()

/** Files being uploaded together. Progress changes without touching the editor. */
class Batch {
  private done: number[]
  private weights: number[]
  private listeners = new Set<() => void>()
  /** 0 to 1, or undefined until the app reports something. */
  private progress: number | undefined
  readonly names: string[]

  constructor(readonly id: number, files: File[]) {
    this.names = files.map((f) => f.name)
    this.done = files.map(() => 0)
    // By size, so a large video counts for more than a small picture.
    this.weights = files.map((f) => Math.max(1, f.size))
  }

  report(index: number, fraction: number, show: boolean) {
    if (!Number.isFinite(fraction)) return
    this.done[index] = Math.max(0, Math.min(1, fraction))
    if (!show && this.progress === undefined) return
    const total = this.weights.reduce((a, b) => a + b, 0)
    this.progress = this.done.reduce((sum, part, i) => sum + part * this.weights[i], 0) / total
    this.listeners.forEach((listener) => listener())
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  getProgress = () => this.progress
}

const start = StateEffect.define<{ batch: Batch; pos: number }>({
  map: (value, changes) => ({ ...value, pos: changes.mapPos(value.pos, 1) }),
})
const finish = StateEffect.define<number>()

function UploadSlot({ batch }: { batch: Batch }) {
  const { components: { UploadPlaceholder } } = useEditorUI()
  const progress = useSyncExternalStore(batch.subscribe, batch.getProgress, batch.getProgress)
  return createElement(UploadPlaceholder, { names: batch.names, progress })
}

// A decoration, so an unfinished upload is never part of the text.
class UploadWidget extends ReactWidget {
  constructor(readonly batch: Batch) { super() }
  eq(other: UploadWidget) { return other.batch.id === this.batch.id }
  render() { return createElement(UploadSlot, { batch: this.batch }) }
}

export const uploadsField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(set, tr) {
    // If the app replaced the text around an upload (another document, say),
    // the file no longer has a place to go.
    if (tr.docChanged && tr.annotation(External)) {
      set = set.update({
        filter: (pos) => {
          let replaced = false
          tr.changes.iterChangedRanges((from, to) => { if (from < pos && to >= pos) replaced = true })
          return !replaced
        },
      })
    }
    set = set.map(tr.changes)
    for (const effect of tr.effects) {
      if (effect.is(start)) {
        const { batch, pos } = effect.value
        set = set.update({ add: [Decoration.widget({ widget: new UploadWidget(batch), side: 1, id: batch.id }).range(pos)] })
      } else if (effect.is(finish)) {
        set = set.update({ filter: (_from, _to, deco) => deco.spec.id !== effect.value })
      }
    }
    return set
  },
  provide: (field) => EditorView.decorations.from(field),
})

function positionOf(view: EditorView, id: number): number | null {
  for (const cursor = view.state.field(uploadsField).iter(); cursor.value; cursor.next()) {
    if (cursor.value.spec.id === id) return cursor.from
  }
  return null
}

export function canUpload(view: EditorView) {
  const config = view.state.facet(editorConfig)()
  return !view.state.readOnly && !!config.media?.upload && resolveFeatures(config.features).media
}

let batches = 0

/** Uploads files and writes them at `at` (by default over the selection), in the order given. */
export async function uploadFiles(view: EditorView, files: File[], at?: number): Promise<void> {
  const media = view.state.facet(editorConfig)().media
  if (!files.length || !canUpload(view) || !media?.upload) return
  const upload = media.upload
  const range = at === undefined ? view.state.selection.main : { from: at, to: at }
  const id = ++batches
  const batch = new Batch(id, files)
  view.dispatch({
    changes: { from: range.from, to: range.to },
    selection: at === undefined ? { anchor: range.from } : undefined,
    effects: start.of({ batch, pos: range.from }),
  })

  const report = (error: unknown, file: File) => {
    const onError = view.state.facet(editorConfig)().media?.onError
    if (onError) onError(error, file)
    else console.error(`Could not add ${file.name}`, error)
  }
  const results = await Promise.allSettled(files.map(async (file, i) => {
    try {
      return await upload(file, (fraction) => batch.report(i, fraction, true))
    } finally {
      // A finished file counts in full, but does not by itself start showing a percentage.
      batch.report(i, 1, false)
    }
  }))
  // The editor was removed while we waited.
  if (!view.dom.isConnected) return

  const written: string[] = []
  const added: File[] = []
  results.forEach((result, i) => {
    if (result.status === 'rejected') return report(result.reason, files[i])
    written.push(mediaMarkdown(result.value.name ?? files[i].name, result.value.url))
    added.push(files[i])
  })

  const pos = positionOf(view, id)
  const lost = pos === null || view.state.readOnly
  if (lost || !written.length) {
    view.dispatch({ effects: finish.of(id) })
    if (lost) added.forEach((file) => report(new Error('The place for this upload is gone'), file))
    return
  }
  // A new line after it, so the caret is clear of the preview.
  const atLineEnd = view.state.doc.lineAt(pos).to === pos
  const insert = written.join('\n') + (atLineEnd ? '\n' : '')
  const { main } = view.state.selection
  view.dispatch({
    changes: { from: pos, insert },
    selection: main.empty && main.head === pos ? { anchor: pos + insert.length } : undefined,
    effects: finish.of(id),
    userEvent: 'input.upload',
  })
}

/** Opens the system file dialog. Call it from a click or key press. */
export function pickFiles(view: EditorView, accept = '') {
  if (!canUpload(view)) return
  const input = document.createElement('input')
  input.type = 'file'
  input.multiple = true
  input.accept = accept
  input.onchange = () => {
    void uploadFiles(view, Array.from(input.files ?? []))
    view.focus()
  }
  input.click()
}
