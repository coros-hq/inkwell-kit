import type { Root, RootContent, Table, TableCell, PhrasingContent } from 'mdast'
import { parseChartSpec } from './chartSpec.js'
import { staticChart } from './staticChart.js'
import { tableGrid } from './tableGrid.js'
import { parseTableSpec } from './tableSpec.js'

// A remark plugin that turns the editor's ```table and ```chart blocks into a table and an SVG.
// Imports no React, CodeMirror, KaTeX or CSS, so it can run on a server or at build time.

type Node = RootContent | Root
type Parent = Node & { children: RootContent[] }

const lines = (s: string): PhrasingContent[] =>
  s.split(/\r\n|\r|\n/).flatMap((line, i): PhrasingContent[] => [...(i ? [{ type: 'break' as const }] : []), ...(line ? [{ type: 'text' as const, value: line }] : [])])

function tableNodes(source: string): RootContent[] | null {
  const parsed = parseTableSpec(source)
  if (!('spec' in parsed) || !parsed.spec.columns.length) return null
  const { title, head, right, body } = tableGrid(parsed.spec, 'Untitled')
  const row = (cells: string[]) => ({ type: 'tableRow' as const, children: cells.map((c): TableCell => ({ type: 'tableCell', children: lines(c) })) })
  const table: Table = { type: 'table', align: right.map((r) => (r ? 'right' : null)), children: [row(head), ...body.map(row)] }
  return [...(title ? [{ type: 'paragraph' as const, children: [{ type: 'strong' as const, children: [{ type: 'text' as const, value: title }] }] }] : []), table]
}

function chartNodes(source: string): RootContent[] | null {
  const figure = staticChart(parseChartSpec(source))
  // An unknown node type with `data.hName` and `data.hChildren` is passed to hast as it is.
  return [{ type: 'inkwellChart', data: { hName: figure.tagName, hProperties: figure.properties, hChildren: figure.children } } as unknown as RootContent]
}

function replacement(node: RootContent): RootContent[] | null {
  // The editor only draws a bare ```table or ```chart: other words after the language are left alone.
  if (node.type !== 'code' || node.meta) return null
  const lang = node.lang?.toLowerCase()
  try {
    return lang === 'table' ? tableNodes(node.value) : lang === 'chart' ? chartNodes(node.value) : null
  } catch {
    return null
  }
}

// A block in a quote is left as it is, as in the editor, where the quote marks would corrupt the JSON.
function walk(parent: Parent, inQuote: boolean) {
  for (let i = 0; i < parent.children.length; i++) {
    const node = parent.children[i]
    const next = inQuote ? null : replacement(node)
    if (next) {
      parent.children.splice(i, 1, ...next)
      i += next.length - 1
    } else if ('children' in node) {
      walk(node as Parent, inQuote || node.type === 'blockquote')
    }
  }
}

/**
 * Replaces ```table blocks with a table and ```chart blocks with an inline SVG.
 * A block it cannot read stays a code block. It never throws.
 */
export function remarkInkwellBlocks() {
  return (tree: Root): void => {
    try {
      walk(tree as Parent, false)
    } catch {
      // Leave the tree as it is.
    }
  }
}

export default remarkInkwellBlocks
