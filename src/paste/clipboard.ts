/**
 * Whether a paste is files for the upload flow. Office apps add a picture of copied text, and a
 * copied file may come with its own name as text; in neither case is the text what was meant to be dropped.
 */
export function isFilePaste(data: Pick<DataTransfer, 'files' | 'getData'>): boolean {
  const files = Array.from(data.files ?? [])
  if (!files.length) return false
  const text = data.getData('text/plain').trim()
  return !text || text === files.map((f) => f.name).join('\n')
}
