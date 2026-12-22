import { defineConfig } from 'vite'

// One file with everything in it, to run with only Node.
export default defineConfig({
  build: {
    ssr: 'scripts/copy-content.ts',
    outDir: '../../dist',
    emptyOutDir: true,
    target: 'node24',
    rollupOptions: { output: { entryFileNames: 'copy-content.mjs', inlineDynamicImports: true } },
  },
  ssr: { noExternal: true },
})
