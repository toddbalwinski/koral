import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'supabase/functions']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  // Layer boundaries: games/ and lib/ must not depend on the React UI.
  {
    files: ['src/games/**/*.{ts,tsx}', 'src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@/app', '@/app/*'], message: 'Only app/ may import app/.' }] },
      ],
    },
  },
  // lib/ stays framework-free: no Phaser.
  {
    files: ['src/lib/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'lib/ must not depend on Phaser.' }],
          patterns: [
            { group: ['@/app', '@/app/*'], message: 'Only app/ may import app/.' },
            { group: ['@/games', '@/games/*'], message: 'lib/ must not depend on games/.' },
          ],
        },
      ],
    },
  },
  prettier,
])
