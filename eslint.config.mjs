// @ts-check
// Nuxt's ESLint preset (generated in .nuxt/eslint.config.mjs by @nuxt/eslint); base style options live in nuxt.config.ts.
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: ['dist/**', '.output/**', '.nuxt/**', 'node_modules/**', 'test-results/**', '.claude/**'],
  },
  {
    rules: {
      // Match the existing code: `} else {` / `} catch {`, and `{ a: string; b: number }` for one-line types.
      '@stylistic/brace-style': ['error', '1tbs', { allowSingleLine: true }],
      '@stylistic/member-delimiter-style': ['error', {
        multiline: { delimiter: 'none' },
        singleline: { delimiter: 'semi', requireLast: false },
      }],
      // The templates are written compactly (short elements and their attributes on one line). These rules would
      // reflow nearly every template, so they are off rather than autofixed.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
    },
  },
)
