import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  // Global ignores
  {
    ignores: ['dist', 'node_modules', 'coverage'],
  },
  
  // Base configs
  eslint.configs.recommended,
  ...tseslint.configs.recommended,

  // Custom Rules
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest, // or globals.vitest if available, but node covers most
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // Ignore unused variables if they start with underscore
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  }
);