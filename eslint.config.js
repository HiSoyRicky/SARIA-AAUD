const globals = require('globals');
const js = require('@eslint/js');
const importPlugin = require('eslint-plugin-import');
const reactPlugin = require('eslint-plugin-react');
const reactHooksPlugin = require('eslint-plugin-react-hooks');

const nodeGlobals = globals.node;
const browserGlobals = globals.browser;

module.exports = [
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      'graphify-out/**',
      'output/**',
      'apps/backend/prisma/generated/**',
    ],
  },
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
    },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: nodeGlobals,
    },
  },
  {
    files: ['apps/backend/**/*.{js,mjs}'],
    languageOptions: {
      sourceType: 'module',
      globals: nodeGlobals,
    },
    plugins: {
      import: importPlugin,
    },
    settings: {
      'import/resolver': {
        node: {
          extensions: ['.js', '.mjs', '.cjs'],
        },
      },
    },
    rules: {
      'import/no-duplicates': 'error',
      'import/no-unresolved': 'error',
      'import/no-cycle': ['error', { maxDepth: Infinity }],
    },
  },
  {
    files: ['apps/frontend/src/**/*.{js,jsx}'],
    languageOptions: {
      sourceType: 'module',
      globals: {
        ...browserGlobals,
        __APP_VERSION__: 'readonly',
      },
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    plugins: {
      import: importPlugin,
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    settings: {
      react: {
        version: 'detect',
      },
      'import/resolver': {
        node: {
          extensions: [
            '.js', '.jsx', '.mjs', '.cjs', '.json', '.css', '.png', '.jpg', '.jpeg', '.svg', '.webp',
          ],
        },
      },
    },
    rules: {
      ...reactPlugin.configs.flat.recommended.rules,
      ...reactPlugin.configs.flat['jsx-runtime'].rules,
      // The app does not adopt the React Compiler preset; keep the standard Hooks correctness rules.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      'import/no-duplicates': 'error',
      // Vite resolves `@/`; resolver-node 0.3.10 also misses these valid package `exports` maps.
      'import/no-unresolved': ['error', {
        ignore: ['^@/', '^uuid$', '^react-to-print$'],
      }],
      'import/no-cycle': ['error', { maxDepth: Infinity }],
      // This codebase validates data at module boundaries instead of using React PropTypes.
      'react/prop-types': 'off',
    },
  },
  {
    files: ['apps/frontend/test/**/*.js', 'apps/frontend/src/**/*.test.js'],
    languageOptions: {
      globals: {
        ...nodeGlobals,
        ...browserGlobals,
      },
    },
  },
  {
    files: [
      'eslint.config.js',
      'tools/**/*.{js,cjs,mjs}',
      'infrastructure/**/*.{js,cjs,mjs}',
      'apps/frontend/*.js',
    ],
    languageOptions: {
      globals: nodeGlobals,
    },
  },
];
