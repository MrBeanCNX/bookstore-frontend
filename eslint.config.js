import pluginVue from 'eslint-plugin-vue'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'

export default defineConfigWithVueTs(
  { name: 'app/files-to-lint', files: ['**/*.{ts,mts,tsx,vue}'] },
  {
    name: 'app/files-to-ignore',
    // src/api/generated is openapi-typescript output — regenerated from the backend's OpenAPI
    // spec (see package.json's generate:types script), same treatment as auto-imports.d.ts.
    ignores: ['**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'src/api/generated/**']
  },
  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,
  {
    rules: {
      'no-var': 'error',
      'eqeqeq': ['error', 'smart'],
      'quotes': ['error', 'single', { allowTemplateLiterals: true }],
      'semi': ['error', 'never'],
      'keyword-spacing': ['error', { before: true, after: true }],
      '@typescript-eslint/no-explicit-any': 'off',
      'space-before-function-paren': ['error', {
        anonymous: 'always',
        named: 'always',
        asyncArrow: 'always'
      }],
      'no-trailing-spaces': ['error', {
        skipBlankLines: false,
        ignoreComments: false
      }],
      'eol-last': ['error', 'always'],
      'object-curly-spacing': ['error', 'always'],
      'func-call-spacing': ['error', 'never'],
      'comma-dangle': ['error', { functions: 'never' }],
      'vue/html-indent': ['error', 2, { ignores: ['VAttribute'] }],
      'vue/script-indent': ['error', 2, { baseIndent: 1, switchCase: 1 }],
      'vue/attributes-order': ['error', {
        order: [
          'DEFINITION',
          'LIST_RENDERING',
          'CONDITIONALS',
          'TWO_WAY_BINDING',
          'CONTENT',
          'OTHER_DIRECTIVES',
          'RENDER_MODIFIERS',
          'GLOBAL',
          ['UNIQUE', 'SLOT'],
          'ATTR_DYNAMIC',
          'ATTR_STATIC',
          'ATTR_SHORTHAND_BOOL',
          'EVENTS'
        ],
        alphabetical: false
      }],
      'vue/max-attributes-per-line': ['error', {
        singleline: { max: 7 },
        multiline: { max: 7 }
      }],
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multi-word-component-names': 'off',
      // Vuetify's v-data-table uses dotted dynamic slot names (#item.status, #item.actions, ...)
      // which this rule otherwise misreads as an (unsupported) v-slot modifier.
      'vue/valid-v-slot': ['error', { allowModifiers: true }]
    }
  }
)
