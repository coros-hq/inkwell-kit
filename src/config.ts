import { Facet } from '@codemirror/state'
import type { LinkAdapter } from './links.js'
import type { SlashCommand } from './completion.js'
import type { Features } from './features.js'
import type { Labels } from './labels.js'
import type { MediaOptions } from './media.js'

/** Host-supplied settings that CodeMirror extensions read at the time they run. */
export interface EditorConfig {
  links?: LinkAdapter
  /** Uploading and loading images, video, audio and files. */
  media?: MediaOptions
  /** Turn parts of the editor off. */
  features?: Partial<Features>
  /** Replace any text the editor shows. */
  labels?: Partial<Labels>
  abbreviations?: Record<string, string>
  abbreviationTrigger?: string
  slashCommands?: SlashCommand[] | ((defaults: SlashCommand[]) => SlashCommand[])
}

// A getter rather than a value, so new props apply without reconfiguring, and
// each editor instance on the page reads only its own settings.
export const editorConfig = Facet.define<() => EditorConfig, () => EditorConfig>({
  combine: (values) => values[0] ?? (() => ({})),
})
