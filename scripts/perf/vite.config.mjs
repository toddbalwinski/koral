// Builds the perf harness (scripts/perf/index.html) on its own, outside the app bundle.
import { fileURLToPath, URL } from 'node:url'

export default {
  root: fileURLToPath(new URL('.', import.meta.url)),
  resolve: { alias: { '@': fileURLToPath(new URL('../../src', import.meta.url)) } },
  build: {
    outDir: fileURLToPath(new URL('../../node_modules/.tmp/perf-dist', import.meta.url)),
    emptyOutDir: true,
  },
  logLevel: 'warn',
}
