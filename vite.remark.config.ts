import { defineConfig } from 'vite'

// The inkwellkit/remark entry is built on its own so nothing is shared with dist/index.js.
// No React plugin and no 'use client' banner: it runs on the server or at build time.
export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: { entry: 'src/remark.ts', formats: ['es'], fileName: 'remark' },
    rollupOptions: {
      // Every bare import is a dependency of the host's bundle. This entry should have none.
      external: (id) => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('\0'),
    },
  },
})
