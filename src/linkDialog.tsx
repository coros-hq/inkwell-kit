import { useState, type CSSProperties } from 'react'
import { Facet, type EditorState } from '@codemirror/state'
import { syntaxTree } from '@codemirror/language'
import { useEditorUI } from './components.js'
import { linkUrl } from './media.js'

/** A request to add or edit the link at `from`–`to`. */
export interface LinkRequest {
  from: number
  to: number
  text: string
  url: string
  /** `from`–`to` is an existing link. */
  editing: boolean
}

export const linkBuilder = Facet.define<(request: LinkRequest) => void, (request: LinkRequest) => void>({
  combine: (values) => values[0] ?? (() => {}),
})

/** The markdown link around the selection, or the selection itself. */
export function linkRequest(state: EditorState): LinkRequest {
  const { from, to } = state.selection.main
  for (const side of [-1, 1] as const) {
    for (let node: any = syntaxTree(state).resolveInner(from, side); node; node = node.parent) {
      if (node.name !== 'Link' || node.to < to) continue
      const match = state.sliceDoc(node.from, node.to).match(/^\[([\s\S]*)\]\(\s*<?([^\s>)]*)>?[^)]*\)$/)
      if (match) return { from: node.from, to: node.to, text: match[1], url: match[2], editing: true }
    }
  }
  return { from, to, text: state.sliceDoc(from, to), url: '', editing: false }
}

/** What the dialog writes: a link, or the bare text when the address was cleared. Null if refused. */
export function linkMarkdown(text: string, url: string): string | null {
  if (!url.trim()) return text
  const address = linkUrl(url)
  if (address === null) return null
  const label = (text.trim() || url.trim()).replace(/\s*\n\s*/g, ' ').replace(/(?<!\\)[[\]]/g, '\\$&')
  return `[${label}](${address})`
}

interface LinkDialogProps {
  request: LinkRequest
  scope: { theme: string; style: CSSProperties; dir?: 'ltr' | 'rtl' }
  onSave: (markdown: string) => void
  onClose: () => void
}

export function LinkDialog({ request, scope, onSave, onClose }: LinkDialogProps) {
  const { components: { Button, Dialog, Input }, labels } = useEditorUI()
  const [text, setText] = useState(request.text)
  const [url, setUrl] = useState(request.url)
  const result = linkMarkdown(text, url)
  const usable = result !== null && (!!url.trim() || request.editing)
  const save = () => (usable ? onSave(result) : onClose())
  const keep = () => {}
  const action = request.editing ? labels.save : labels.insert

  return (
    <Dialog
      title={request.editing ? labels.editLinkTitle : labels.insertLinkTitle}
      closeLabel={labels.close}
      onClose={onClose}
      onSubmit={save}
      footer={
        <div className="ink-scope ink-actions" data-theme={scope.theme} dir={scope.dir} style={scope.style}>
          <span className="ink-push" />
          <Button label={labels.cancel} variant="outline" onMouseDown={keep} onClick={onClose}>{labels.cancel}</Button>
          <Button label={action} variant="primary" disabled={!usable} onMouseDown={keep} onClick={save}>{action}</Button>
        </div>
      }
    >
      <div className="ink-scope ink-chart-form" data-theme={scope.theme} dir={scope.dir} style={scope.style}>
        <div className="ink-field">
          <span>{labels.linkAddress}</span>
          <Input label={labels.linkAddress} value={url} placeholder="https://" onChange={setUrl} />
        </div>
        <div className="ink-field">
          <span>{labels.linkText}</span>
          <Input label={labels.linkText} value={text} placeholder={labels.optional} onChange={setText} />
        </div>
      </div>
    </Dialog>
  )
}
