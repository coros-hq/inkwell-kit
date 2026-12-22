// Budgets for `pnpm size`, in bytes of gzip. Each is the value measured on 2026-12-21 plus about 5%.
// Measured with a Vite 7 production build of scripts/size-fixture/app against dist, Node 24.22.1.
// Raise one only for a reason you can put in the pull request (see docs/releasing.md).
export const BUDGETS = {
  // Entry chunk + its static imports + CSS, minus the same app with only React (React 19.3.1).
  // Measured: 187,034 B (README said about 232 kB). Limit: +5%.
  initialNoMath: {
    limit: 196_400,
    hint: 'Something new is in the first load. A static import of KaTeX or of a grammar is the usual cause.',
  },
  // katex.mjs + katex.min.css, the chunks loaded by the dynamic imports in src/math.ts. Fonts are not counted,
  // because a formula only fetches the ones it uses. Measured: 85,496 B (JS 77,517 + CSS 7,979). Limit: +5%.
  katexLazy: {
    limit: 89_800,
    hint: 'KaTeX or its CSS grew, usually after a dependency bump.',
  },
  // dist/remark.js on its own (it has no imports). Measured: 4,215 B. Limit: +5%.
  remark: {
    limit: 4_430,
    hint: 'The remark entry grew. It should stay small and free of editor code.',
  },
}

// What dist/remark.js must never import.
export const FORBIDDEN_IN_REMARK = [/^react(-dom)?(\/|$)/, /^@codemirror\//, /^@lezer\//, /^katex(\/|$)/, /^lucide-react/, /\.css$/]
