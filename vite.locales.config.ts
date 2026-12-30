import { defineConfig } from 'vite'

// The inkwellkit/locales/* entries are built on their own: plain objects with no imports, so a host
// that uses one pays for its strings only, and nothing is shared with dist/index.js.
export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: { 'locales/zh': 'src/locales/zh.ts', 'locales/ja': 'src/locales/ja.ts', 'locales/ur': 'src/locales/ur.ts' },
      formats: ['es'],
    },
    rollupOptions: {
      external: (id) => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('\0'),
    },
  },
})
