# Graph Report - inkwell-editor  (2026-12-07)

## Corpus Check
- 41 files · ~23,982 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 432 nodes · 739 edges · 33 communities (23 shown, 10 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.57)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a36f75c2`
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
- [[_COMMUNITY_dependencies|dependencies]]
- [[_COMMUNITY_CustomCodeActionsWidget|CustomCodeActionsWidget]]
- [[_COMMUNITY_compilerOptions|compilerOptions]]
- [[_COMMUNITY_PortalStore|PortalStore]]
- [[_COMMUNITY_completionTheme.ts|completionTheme.ts]]
- [[_COMMUNITY_scripts|scripts]]
- [[_COMMUNITY_AlertTitleWidget|AlertTitleWidget]]
- [[_COMMUNITY_BulletWidget|BulletWidget]]
- [[_COMMUNITY_CustomCheckboxWidget|CustomCheckboxWidget]]
- [[_COMMUNITY_CheckboxWidget|CheckboxWidget]]
- [[_COMMUNITY_OrderedMarkWidget|OrderedMarkWidget]]
- [[_COMMUNITY_CodeCopyWidget|CodeCopyWidget]]
- [[_COMMUNITY_HorizontalRuleWidget|HorizontalRuleWidget]]
- [[_COMMUNITY_peerDependencies|peerDependencies]]
- [[_COMMUNITY_vite.config.ts|vite.config.ts]]
- [[_COMMUNITY_css.d.ts|css.d.ts]]

## God Nodes (most connected - your core abstractions)
1. `InkwellKit` - 17 edges
2. `useEditorUI()` - 16 edges
3. `compilerOptions` - 11 edges
4. `ChartSpec` - 9 edges
5. `EditorConfig` - 9 edges
6. `ReactWidget` - 9 edges
7. `cn()` - 8 edges
8. `Toolbar()` - 8 edges
9. `parseChartSpec()` - 8 edges
10. `editorSnapshot` - 8 edges

## Surprising Connections (you probably didn't know these)
- `readHostStyles()` --references--> `css`  [EXTRACTED]
  src/hostTheme.ts → playground/components.json
- `type()` --references--> `InkwellKitHandle`  [EXTRACTED]
  test/editor.test.tsx → src/InkwellKit.tsx
- `Page()` --calls--> `useEditorState()`  [INFERRED]
  test/customization.test.tsx → src/InkwellKit.tsx
- `App()` --references--> `TOOLBAR_POSITIONS`  [EXTRACTED]
  playground/main.tsx → src/Toolbar.tsx
- `resolveHostTheme()` --calls--> `color()`  [INFERRED]
  src/hostTheme.ts → src/Chart.tsx

## Import Cycles
- None detected.

## Communities (33 total, 10 thin omitted)

### Community 0 - "InkwellKit.tsx"
Cohesion: 0.05
Nodes (32): buildChartDecorations(), ChartBlock, chartBlocks(), chartBuilder, chartPreviewField, ChartRequest, ChartSlot(), ChartSlotProps (+24 more)

### Community 1 - "index.ts"
Cohesion: 0.07
Nodes (38): App(), ChartSpec, CommandId, editorSnapshot, runCommand(), ButtonProps, ChartProps, CheckboxProps (+30 more)

### Community 2 - "completion.ts"
Cohesion: 0.15
Nodes (23): abbreviationCompletion(), abbreviationParts(), alertSubmenu(), BUILT_IN_ABBREVIATIONS, DEFAULT_SLASH_COMMANDS, isoDate(), linkCompletion(), localDate() (+15 more)

### Community 3 - "tables.ts"
Cohesion: 0.10
Nodes (22): buildTableDecorations(), buildTablePreviewDecorations(), escapeHtml(), isInCodeBlock(), isSeparatorRow(), isTableRow(), overlapsAny(), overlapsSelection() (+14 more)

### Community 4 - "commands.ts"
Cohesion: 0.15
Nodes (20): block(), EMPTY_SNAPSHOT, inline(), LINE_FORMATS, NODE_FORMATS, sameSnapshot(), applyBlockFormat(), applyBulletColorFormat() (+12 more)

### Community 5 - "InkwellKit"
Cohesion: 0.10
Nodes (20): Abbreviations and shortcuts, Building your own toolbar, Charts, Choosing buttons, Develop, InkwellKit, Install, Labels (+12 more)

### Community 6 - "chartSpec.ts"
Cohesion: 0.15
Nodes (15): ChartDialog(), ChartDialogProps, Form, initialForm(), toSpec(), CHART_TYPES, chartBlock(), ChartDataset (+7 more)

### Community 7 - "devDependencies"
Cohesion: 0.11
Nodes (19): devDependencies, class-variance-authority, clsx, jsdom, radix-ui, react, react-dom, tailwind-merge (+11 more)

### Community 8 - "useEditorUI"
Cohesion: 0.18
Nodes (15): barPath(), Cartesian(), color(), DefaultChart(), format(), niceScale(), PAD, Pie() (+7 more)

### Community 9 - "components.json"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 10 - "links.ts"
Cohesion: 0.20
Nodes (12): HostStyles, Mode, readHostStyles(), resolveHostTheme(), SHADCN_COLORS, useHostTheme(), FoundLink, linkAt() (+4 more)

### Community 11 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, paths (+5 more)

### Community 12 - "package.json"
Cohesion: 0.17
Nodes (12): description, exports, ./style.css, files, import, keywords, license, name (+4 more)

### Community 13 - "main.tsx"
Cohesion: 0.33
Nodes (8): Button(), buttonVariants, Switch(), ToggleGroup(), ToggleGroupItem(), cn(), NOTES, OWN_COMPONENTS

### Community 14 - "livePreview.ts"
Cohesion: 0.24
Nodes (11): ALERT_META, ALERT_TYPES, parseAlertType(), activeLineSet(), buildLiveMarkdownDecorations(), buildWikiLinkDecorations(), CONCEALED_MARK_NODES, decorateBlockLines() (+3 more)

### Community 15 - "dependencies"
Cohesion: 0.20
Nodes (10): dependencies, @codemirror/autocomplete, @codemirror/commands, @codemirror/lang-markdown, @codemirror/language, @codemirror/language-data, @codemirror/state, @codemirror/view (+2 more)

### Community 16 - "CustomCodeActionsWidget"
Cohesion: 0.25
Nodes (3): CodeActionsSlot(), codeIn(), CustomCodeActionsWidget

### Community 17 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, declaration, emitDeclarationOnly, noEmit, outDir, rootDir, extends, include

### Community 19 - "completionTheme.ts"
Cohesion: 0.43
Nodes (5): autocompleteTheme, ICON_GLYPH, iconRules(), iconSvg(), MENU_ICONS

### Community 20 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, prepublishOnly, test, typecheck

### Community 28 - "peerDependencies"
Cohesion: 0.67
Nodes (3): peerDependencies, react, react-dom

## Knowledge Gaps
- **132 isolated node(s):** `name`, `version`, `description`, `keywords`, `license` (+127 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `readHostStyles()` connect `links.ts` to `components.json`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Why does `css` connect `components.json` to `links.ts`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **What connects `name`, `version`, `description` to the rest of the system?**
  _132 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `InkwellKit.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05333333333333334 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06857142857142857 - nodes in this community are weakly interconnected._
- **Should `completion.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1452991452991453 - nodes in this community are weakly interconnected._
- **Should `tables.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09971509971509972 - nodes in this community are weakly interconnected._