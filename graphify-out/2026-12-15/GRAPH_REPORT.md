# Graph Report - inkwell-editor  (2026-12-07)

## Corpus Check
- 46 files · ~28,666 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 491 nodes · 880 edges · 33 communities (25 shown, 8 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.57)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a2963304`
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

## God Nodes (most connected - your core abstractions)
1. `useEditorUI()` - 25 edges
2. `InkwellKit` - 18 edges
3. `ReactWidget` - 13 edges
4. `EditorConfig` - 12 edges
5. `compilerOptions` - 11 edges
6. `resolveFeatures()` - 10 edges
7. `ChartSpec` - 9 edges
8. `buildLiveMarkdownDecorations()` - 9 edges
9. `mediaWidget` - 9 edges
10. `cn()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `uploadFiles()` --indirect_call--> `file()`  [INFERRED]
  src/uploads.ts → test/media.test.tsx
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

## Communities (33 total, 8 thin omitted)

### Community 0 - "InkwellKit.tsx"
Cohesion: 0.08
Nodes (18): EditorComponents, buildShellDecorations(), codeHighlighting, codeTokenHighlightStyle, decorateShellLine(), inkwellKitHighlightStyle, markdownHighlighting, SHELL_LANGS (+10 more)

### Community 1 - "index.ts"
Cohesion: 0.09
Nodes (32): barPath(), Cartesian(), color(), DefaultChart(), format(), niceScale(), PAD, Pie() (+24 more)

### Community 2 - "completion.ts"
Cohesion: 0.07
Nodes (39): abbreviationCompletion(), abbreviationParts(), alertSubmenu(), BUILT_IN_ABBREVIATIONS, completion, DEFAULT_SLASH_COMMANDS, isoDate(), linkCompletion() (+31 more)

### Community 3 - "tables.ts"
Cohesion: 0.07
Nodes (31): buildChartDecorations(), ChartBlock, chartBlocks(), chartBuilder, chartPreviewField, ChartRequest, ChartSlot(), ChartSlotProps (+23 more)

### Community 4 - "commands.ts"
Cohesion: 0.15
Nodes (20): block(), EMPTY_SNAPSHOT, inline(), LINE_FORMATS, NODE_FORMATS, sameSnapshot(), applyBlockFormat(), applyBulletColorFormat() (+12 more)

### Community 5 - "InkwellKit"
Cohesion: 0.09
Nodes (21): Abbreviations and shortcuts, Building your own toolbar, Charts, Choosing buttons, Develop, Images and files, InkwellKit, Install (+13 more)

### Community 6 - "chartSpec.ts"
Cohesion: 0.14
Nodes (17): linkBuilder, LinkDialog(), LinkDialogProps, linkMarkdown(), linkRequest, allowedSource(), compact(), EXTENSIONS (+9 more)

### Community 7 - "devDependencies"
Cohesion: 0.11
Nodes (19): devDependencies, class-variance-authority, clsx, jsdom, radix-ui, react, react-dom, tailwind-merge (+11 more)

### Community 8 - "useEditorUI"
Cohesion: 0.14
Nodes (20): CommandId, editorSnapshot, runCommand(), Side, InkwellKitHandle, ColorMenuId, COLORS, CustomToolbarItem (+12 more)

### Community 9 - "components.json"
Cohesion: 0.12
Nodes (16): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+8 more)

### Community 10 - "links.ts"
Cohesion: 0.11
Nodes (10): DefaultCodeBlockActions(), DefaultFileCard(), DefaultUploadPlaceholder(), EditorUI, EditorUIContext, MenuItemProps, MenuProps, SlashMenuProps (+2 more)

### Community 11 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, paths (+5 more)

### Community 12 - "package.json"
Cohesion: 0.06
Nodes (31): dependencies, @codemirror/autocomplete, @codemirror/commands, @codemirror/lang-markdown, @codemirror/language, @codemirror/language-data, @codemirror/state, @codemirror/view (+23 more)

### Community 13 - "main.tsx"
Cohesion: 0.24
Nodes (11): Button(), buttonVariants, Switch(), ToggleGroup(), ToggleGroupItem(), cn(), App(), NOTES (+3 more)

### Community 14 - "livePreview.ts"
Cohesion: 0.23
Nodes (13): ALERT_META, ALERT_TYPES, parseAlertType(), resolveFeatures(), resolveLabels(), activeLineSet(), buildLiveMarkdownDecorations(), buildWikiLinkDecorations() (+5 more)

### Community 16 - "CustomCodeActionsWidget"
Cohesion: 0.25
Nodes (3): CodeActionsSlot(), codeIn(), CustomCodeActionsWidget

### Community 17 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, declaration, emitDeclarationOnly, noEmit, outDir, rootDir, extends, include

### Community 18 - "PortalStore"
Cohesion: 0.12
Nodes (17): ButtonProps, CheckboxProps, CodeBlockActionsProps, DEFAULT_COMPONENTS, DialogProps, FileCardProps, InputProps, MediaProps (+9 more)

### Community 19 - "completionTheme.ts"
Cohesion: 0.36
Nodes (6): autocompleteTheme, ICON_GLYPH, iconRules(), MenuIcon(), iconSvg(), MENU_ICONS

### Community 23 - "CustomCheckboxWidget"
Cohesion: 0.25
Nodes (3): CheckboxSlot(), CustomCheckboxWidget, ReactWidget

### Community 28 - "SlashMenuLayer.tsx"
Cohesion: 0.40
Nodes (5): SlashMenuItem, caretIn(), SlashMenuLayer(), slashMenuState(), SlashState

## Knowledge Gaps
- **136 isolated node(s):** `name`, `version`, `description`, `keywords`, `license` (+131 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useEditorUI()` connect `links.ts` to `index.ts`, `completion.ts`, `tables.ts`, `chartSpec.ts`, `useEditorUI`, `livePreview.ts`, `CustomCodeActionsWidget`, `CustomCheckboxWidget`, `SlashMenuLayer.tsx`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **Why does `readHostStyles()` connect `index.ts` to `components.json`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Why does `css` connect `components.json` to `index.ts`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **What connects `name`, `version`, `description` to the rest of the system?**
  _136 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `InkwellKit.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07936507936507936 - nodes in this community are weakly interconnected._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08536585365853659 - nodes in this community are weakly interconnected._
- **Should `completion.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06509803921568627 - nodes in this community are weakly interconnected._