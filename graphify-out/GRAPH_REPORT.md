# Graph Report - inkwell-editor  (2026-12-15)

## Corpus Check
- 65 files · ~40,743 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 651 nodes · 1183 edges · 53 communities (44 shown, 9 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 40 edges (avg confidence: 0.59)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8d619fef`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_InkwellKit.tsx|InkwellKit.tsx]]
- [[_COMMUNITY_index.ts|index.ts]]
- [[_COMMUNITY_completion.ts|completion.ts]]
- [[_COMMUNITY_tables.ts|tables.ts]]
- [[_COMMUNITY_commands.ts|commands.ts]]
- [[_COMMUNITY_InkwellKit|InkwellKit]]
- [[_COMMUNITY_chartSpec.ts|chartSpec.ts]]
- [[_COMMUNITY_devDependencies|devDependencies]]
- [[_COMMUNITY_useEditorUI|useEditorUI]]
- [[_COMMUNITY_components.json|components.json]]
- [[_COMMUNITY_links.ts|links.ts]]
- [[_COMMUNITY_compilerOptions|compilerOptions]]
- [[_COMMUNITY_package.json|package.json]]
- [[_COMMUNITY_main.tsx|main.tsx]]
- [[_COMMUNITY_livePreview.ts|livePreview.ts]]
- [[_COMMUNITY_CustomCodeActionsWidget|CustomCodeActionsWidget]]
- [[_COMMUNITY_compilerOptions|compilerOptions]]
- [[_COMMUNITY_PortalStore|PortalStore]]
- [[_COMMUNITY_completionTheme.ts|completionTheme.ts]]
- [[_COMMUNITY_AlertTitleWidget|AlertTitleWidget]]
- [[_COMMUNITY_BulletWidget|BulletWidget]]
- [[_COMMUNITY_CustomCheckboxWidget|CustomCheckboxWidget]]
- [[_COMMUNITY_CheckboxWidget|CheckboxWidget]]
- [[_COMMUNITY_OrderedMarkWidget|OrderedMarkWidget]]
- [[_COMMUNITY_CodeCopyWidget|CodeCopyWidget]]
- [[_COMMUNITY_HorizontalRuleWidget|HorizontalRuleWidget]]
- [[_COMMUNITY_SlashMenuLayer.tsx|SlashMenuLayer.tsx]]
- [[_COMMUNITY_vite.config.ts|vite.config.ts]]
- [[_COMMUNITY_css.d.ts|css.d.ts]]
- [[_COMMUNITY_markdownSupport.ts|markdownSupport.ts]]
- [[_COMMUNITY_charts.ts|charts.ts]]
- [[_COMMUNITY_ReactWidget|ReactWidget]]
- [[_COMMUNITY_dataTables.ts|dataTables.ts]]
- [[_COMMUNITY_copy-table-check.mjs|copy-table-check.mjs]]
- [[_COMMUNITY_highlighting.ts|highlighting.ts]]
- [[_COMMUNITY_math.ts|math.ts]]
- [[_COMMUNITY_links.ts|links.ts]]
- [[_COMMUNITY_KatexWidget|KatexWidget]]
- [[_COMMUNITY_Changelog|Changelog]]
- [[_COMMUNITY_copy-table.tsx|copy-table.tsx]]

## God Nodes (most connected - your core abstractions)
1. `useEditorUI()` - 34 edges
2. `InkwellKit` - 19 edges
3. `ReactWidget` - 15 edges
4. `cn()` - 12 edges
5. `EditorConfig` - 12 edges
6. `compilerOptions` - 11 edges
7. `resolveFeatures()` - 10 edges
8. `ChartSpec` - 9 edges
9. `buildLiveMarkdownDecorations()` - 9 edges
10. `insertNewlineContinueMarkupCommand()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `deleteMarkupBackward()` --indirect_call--> `doc()`  [INFERRED]
  src/markdownSupport.ts → test/copyTable.test.tsx
- `readHostStyles()` --references--> `css`  [EXTRACTED]
  src/hostTheme.ts → playground/components.json
- `App()` --indirect_call--> `file()`  [INFERRED]
  playground/main.tsx → test/media.test.tsx
- `type()` --references--> `InkwellKitHandle`  [EXTRACTED]
  test/editor.test.tsx → src/InkwellKit.tsx
- `Page()` --calls--> `useEditorState()`  [INFERRED]
  test/customization.test.tsx → src/InkwellKit.tsx

## Import Cycles
- None detected.

## Communities (53 total, 9 thin omitted)

### Community 0 - "InkwellKit.tsx"
Cohesion: 0.12
Nodes (11): EditorUIContext, highlightMarkPlugin, darkExtension(), InkwellKit, interactions, ThemeMode, ThemeOptions, useEditorState() (+3 more)

### Community 1 - "index.ts"
Cohesion: 0.09
Nodes (29): barPath(), Cartesian(), color(), DefaultChart(), format(), niceScale(), PAD, Pie() (+21 more)

### Community 2 - "completion.ts"
Cohesion: 0.17
Nodes (18): ALERT_META, ALERT_TYPES, abbreviationCompletion(), abbreviationParts(), alertSubmenu(), BUILT_IN_ABBREVIATIONS, completion, DEFAULT_SLASH_COMMANDS (+10 more)

### Community 3 - "tables.ts"
Cohesion: 0.12
Nodes (17): buildTableDecorations(), buildTablePreviewDecorations(), escapeHtml(), isInCodeBlock(), isSeparatorRow(), isTableRow(), renderInlineCell(), SelectionAwareValue (+9 more)

### Community 4 - "commands.ts"
Cohesion: 0.15
Nodes (20): block(), EMPTY_SNAPSHOT, inline(), LINE_FORMATS, NODE_FORMATS, sameSnapshot(), applyBlockFormat(), applyBulletColorFormat() (+12 more)

### Community 5 - "InkwellKit"
Cohesion: 0.09
Nodes (22): Abbreviations and shortcuts, Building your own toolbar, Charts, Choosing buttons, Data tables, Develop, Images and files, InkwellKit (+14 more)

### Community 6 - "chartSpec.ts"
Cohesion: 0.06
Nodes (34): App(), pick(), linkBuilder, LinkDialog(), LinkDialogProps, linkMarkdown(), linkRequest, allowedSource() (+26 more)

### Community 7 - "devDependencies"
Cohesion: 0.09
Nodes (22): devDependencies, class-variance-authority, clsx, jsdom, playwright-core, radix-ui, react, react-day-picker (+14 more)

### Community 8 - "useEditorUI"
Cohesion: 0.15
Nodes (19): CommandId, editorSnapshot, runCommand(), InkwellKitHandle, ColorMenuId, COLORS, CustomToolbarItem, DEFAULT_TOOLBAR (+11 more)

### Community 9 - "components.json"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 10 - "links.ts"
Cohesion: 0.09
Nodes (20): ButtonProps, ChartProps, CheckboxProps, CodeBlockActionsProps, DatePickerProps, DEFAULT_COMPONENTS, DialogProps, EditorComponents (+12 more)

### Community 11 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, paths (+5 more)

### Community 12 - "package.json"
Cohesion: 0.05
Nodes (40): bugs, url, dependencies, @codemirror/autocomplete, @codemirror/commands, @codemirror/language, @codemirror/language-data, @codemirror/state (+32 more)

### Community 13 - "main.tsx"
Cohesion: 0.28
Nodes (10): Button(), buttonVariants, Calendar(), PopoverContent(), Switch(), ToggleGroup(), ToggleGroupItem(), cn() (+2 more)

### Community 14 - "livePreview.ts"
Cohesion: 0.31
Nodes (9): parseAlertType(), activeLineSet(), buildLiveMarkdownDecorations(), buildWikiLinkDecorations(), CONCEALED_MARK_NODES, decorateBlockLines(), liveMarkdownPlugin, SyntaxNodeLike (+1 more)

### Community 16 - "CustomCodeActionsWidget"
Cohesion: 0.17
Nodes (4): CodeActionsSlot(), CodeCopyWidget, codeIn(), CustomCodeActionsWidget

### Community 17 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, declaration, emitDeclarationOnly, noEmit, outDir, rootDir, extends, include

### Community 18 - "PortalStore"
Cohesion: 0.31
Nodes (8): SlashCommand, EditorConfig, Features, InkwellKitProps, DEFAULT_LABELS, Labels, LinkAdapter, MediaOptions

### Community 19 - "completionTheme.ts"
Cohesion: 0.36
Nodes (5): autocompleteTheme, ICON_GLYPH, iconRules(), iconSvg(), MENU_ICONS

### Community 26 - "CodeCopyWidget"
Cohesion: 0.08
Nodes (37): chip(), ColumnHeader(), CopyMarkdownButton(), DataTableProps, OptionMenu(), SelectCell(), TYPE_ICONS, dataTableToMarkdown() (+29 more)

### Community 28 - "SlashMenuLayer.tsx"
Cohesion: 0.16
Nodes (16): DefaultCodeBlockActions(), DefaultFileCard(), DefaultUploadPlaceholder(), SourceButton(), useEditorUI(), Calendar(), DefaultDatePicker(), firstWeekday() (+8 more)

### Community 33 - "markdownSupport.ts"
Cohesion: 0.12
Nodes (21): Text, blankLine(), Context, contextNodeForDelete(), data, deleteMarkupBackward(), getContext(), insertNewlineContinueMarkup (+13 more)

### Community 34 - "charts.ts"
Cohesion: 0.15
Nodes (10): buildChartDecorations(), ChartBlock, chartBlocks(), chartBuilder, chartPreviewField, ChartRequest, ChartSlot(), ChartSlotProps (+2 more)

### Community 35 - "ReactWidget"
Cohesion: 0.18
Nodes (5): disposers, Host, Portal, PortalStore, ReactWidget

### Community 36 - "dataTables.ts"
Cohesion: 0.20
Nodes (8): DataTable(), Block, buildDecorations(), dataTableBlocks(), dataTablePreviewField, DataTableSlot(), DataTableWidget, overlapsSelection()

### Community 37 - "copy-table-check.mjs"
Cohesion: 0.36
Nodes (9): check(), copyButton(), copyCase(), EXPECTED_MARKDOWN, failureCase(), fallbackCase(), hiddenCase(), readClipboard() (+1 more)

### Community 38 - "highlighting.ts"
Cohesion: 0.28
Nodes (8): buildShellDecorations(), codeHighlighting, codeTokenHighlightStyle, decorateShellLine(), inkwellKitHighlightStyle, markdownHighlighting, SHELL_LANGS, shellHighlightPlugin

### Community 39 - "math.ts"
Cohesion: 0.33
Nodes (8): buildMathDecorations(), inlineRegExp(), Katex, MATH_FENCE_LANGS, mathPreviewField, overlapsAny(), selectionAwareField(), selectionTouches()

### Community 40 - "links.ts"
Cohesion: 0.33
Nodes (6): FoundLink, linkAt(), LinkSuggestion, LinkTarget, openExternalDefault(), safeDecode()

### Community 42 - "Changelog"
Cohesion: 0.50
Nodes (3): Added, Changelog, Unreleased

### Community 43 - "copy-table.tsx"
Cohesion: 0.50
Nodes (3): params, ref, table

## Knowledge Gaps
- **166 isolated node(s):** `name`, `version`, `description`, `homepage`, `type` (+161 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useEditorUI()` connect `SlashMenuLayer.tsx` to `index.ts`, `completion.ts`, `charts.ts`, `dataTables.ts`, `chartSpec.ts`, `useEditorUI`, `links.ts`, `livePreview.ts`, `CustomCodeActionsWidget`, `CustomCheckboxWidget`, `CodeCopyWidget`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Why does `readHostStyles()` connect `index.ts` to `components.json`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Why does `css` connect `components.json` to `index.ts`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `name`, `version`, `description` to the rest of the system?**
  _166 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `InkwellKit.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11578947368421053 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09388335704125178 - nodes in this community are weakly interconnected._
- **Should `tables.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.11688311688311688 - nodes in this community are weakly interconnected._