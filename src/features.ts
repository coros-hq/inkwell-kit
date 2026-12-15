/** Parts of the editor that can be turned off. All are on by default. */
export interface Features {
  charts: boolean
  /** `$inline$`, `$$block$$` and ```math fences, drawn with KaTeX. */
  math: boolean
  /** Editable ```table blocks with typed columns. */
  dataTables: boolean
  tables: boolean
  alerts: boolean
  /** `==marks==`, highlight, text and bullet colors. */
  highlights: boolean
  wikilinks: boolean
  /** Previews for `![alt](url)`, and uploading. */
  media: boolean
  /** Pasting formatted text (Word, Google Docs, Notion, web pages) keeps its structure as markdown. */
  richPaste: boolean
}

export const resolveFeatures = (features?: Partial<Features>): Features => ({
  charts: true, math: true, dataTables: true, tables: true, alerts: true, highlights: true, wikilinks: true, media: true, richPaste: true, ...features,
})
