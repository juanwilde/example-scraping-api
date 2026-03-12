// @ts-check
import eslint from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import unusedImportsPlugin from 'eslint-plugin-unused-imports';
import jestPlugin from 'eslint-plugin-jest';
import globals from 'globals';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export default [
  eslint.configs.recommended,
  // Configuration for JavaScript files
  {
    files: ['**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      'unused-imports': unusedImportsPlugin,
    },
    rules: {
      'quotes': ['error', 'single', { 'allowTemplateLiterals': true }],
      'object-curly-spacing': ['error', 'always'],
      'indent': ['error', 2],
      'no-trailing-spaces': 'error',
      'semi': ['error', 'never'],
      'new-parens': 'error',
      'comma-dangle': ['error', 'always-multiline'],
      'keyword-spacing': 'error',
      'no-multiple-empty-lines': ['error', { max: 1 }],
      'unused-imports/no-unused-imports': 'error',
      'sort-imports': ['error', { ignoreCase: true, ignoreDeclarationSort: true }],
    },
  },
  // Configuration for TypeScript files
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
      globals: {
        ...globals.node,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'unused-imports': unusedImportsPlugin,
    },
    rules: {
      'quotes': ['error', 'single', { 'allowTemplateLiterals': true }],
      'object-curly-spacing': ['error', 'always'],
      'indent': ['error', 2],
      'no-trailing-spaces': 'error',
      'semi': ['error', 'never'],
      'new-parens': 'error',
      'comma-dangle': ['error', 'always-multiline'],
      '@typescript-eslint/no-empty-interface': 'off',
      'keyword-spacing': 'error',
      'no-multiple-empty-lines': ['error', { max: 1 }],
      'unused-imports/no-unused-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'sort-imports': ['error', { ignoreCase: true, ignoreDeclarationSort: true }],
      '@typescript-eslint/no-unused-vars': ['error', { 'argsIgnorePattern': '^_', 'varsIgnorePattern': '^_' }],
      'no-unused-vars': 'off',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        {
          checksVoidReturn: {
            arguments: true,
            attributes: true,
          },
        },
      ],
    },
  },
  // Configuration for test files (Jest)
  {
    files: ['**/*.spec.ts', '**/*.test.ts'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
      globals: {
        ...jestPlugin.environments.globals.globals,
      },
    },
    plugins: {
      '@typescript-eslint': tsPlugin,
      'unused-imports': unusedImportsPlugin,
      'jest': jestPlugin,
    },
    rules: {
      'quotes': ['error', 'single', { 'allowTemplateLiterals': true }],
      'object-curly-spacing': ['error', 'always'],
      'indent': ['error', 2],
      'no-trailing-spaces': 'error',
      'semi': ['error', 'never'],
      'new-parens': 'error',
      'comma-dangle': ['error', 'always-multiline'],
      '@typescript-eslint/no-empty-interface': 'off',
      'keyword-spacing': 'error',
      'no-multiple-empty-lines': ['error', { max: 1 }],
      'unused-imports/no-unused-imports': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      'sort-imports': ['error', { ignoreCase: true, ignoreDeclarationSort: true }],
      '@typescript-eslint/no-unused-vars': ['error', { 'argsIgnorePattern': '^_', 'varsIgnorePattern': '^_' }],
      'no-unused-vars': 'off',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/require-await': 'error',
      '@typescript-eslint/no-misused-promises': [
        'error',
        {
          checksVoidReturn: {
            arguments: true,
            attributes: true,
          },
        },
      ],
      // Jest-specific rules
      'jest/no-disabled-tests': 'warn',
      'jest/no-focused-tests': 'error',
      'jest/no-identical-title': 'error',
      'jest/prefer-to-have-length': 'warn',
      'jest/valid-expect': 'error',
    },
  },
]
