import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      setupFiles: ['tests/setup.ts'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov'],
        include: ['src/**/*.ts', 'server/**/*.ts'],
        exclude: ['**/__tests__/**', '**/*.test.ts', 'src/main.ts'],
        thresholds: {
          lines: 90,
          functions: 90,
          statements: 88,
          branches: 76,
        },
      },
    },
  }),
);
