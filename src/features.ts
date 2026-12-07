/** Parts of the editor that can be turned off. All are on by default. */
export interface Features {
  charts: boolean
  tables: boolean
  alerts: boolean
  /** `==marks==`, highlight, text and bullet colors. */
  highlights: boolean
  wikilinks: boolean
}

export const resolveFeatures = (features?: Partial<Features>): Features => ({
  charts: true, tables: true, alerts: true, highlights: true, wikilinks: true, ...features,
})
