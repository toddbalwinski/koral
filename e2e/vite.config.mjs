// Builds the real app with an in-memory Supabase (e2e/supabase-mock.ts) for the smoke test.
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))

export default {
  root: here('..'),
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@/lib/supabase', replacement: here('./supabase-mock.ts') },
      { find: '@', replacement: here('../src') },
    ],
  },
  build: { outDir: here('../node_modules/.tmp/e2e-dist'), emptyOutDir: true },
  logLevel: 'warn',
}
