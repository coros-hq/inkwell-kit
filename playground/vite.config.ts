import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  base: process.env.PLAYGROUND_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': root.replace(/\/$/, '') } },
  build: { outDir: fileURLToPath(new URL('../playground-dist', import.meta.url)), emptyOutDir: true },
})
