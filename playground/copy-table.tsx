// A bare page for scripts/copy-table-check.mjs: the editor with one data table in it.
// ?readonly=1 shows it read-only; ?theme=dark gives it the dark theme.
import { createRef, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { InkwellKit, type InkwellKitHandle } from '../src'

const table = {
  title: 'Reading | list',
  columns: [
    { id: 'c1', name: 'Title', type: 'text' },
    { id: 'c2', name: 'Pages', type: 'number' },
    { id: 'c3', name: 'Status', type: 'select', options: [{ id: 'o1', label: 'Reading', color: 'blue' }] },
    { id: 'c4', name: 'Done', type: 'checkbox' },
    { id: 'c5', name: '', type: 'date' },
  ],
  rows: [
    { id: 'r1', cells: { c1: 'Dune | part 1', c2: 412, c3: 'o1', c4: true, c5: '2026-12-14' } },
    { id: 'r2', cells: { c1: 'Two\nlines <b>', c2: 1234.5, c4: false } },
  ],
}
export const DOC = `intro\n\n\`\`\`table\n${JSON.stringify(table)}\n\`\`\`\n\nend\n`

const params = new URLSearchParams(location.search)
const ref = createRef<InkwellKitHandle>()
;(window as unknown as { __ref: typeof ref }).__ref = ref

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ height: '100%' }}>
      <InkwellKit
        ref={ref}
        defaultValue={DOC}
        readOnly={params.has('readonly')}
        theme={params.get('theme') === 'dark' ? 'dark' : 'light'}
        aria-label="Notes"
      />
    </div>
  </StrictMode>,
)
