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
        include: ['src/**/*.{ts,vue}', 'server/**/*.ts'],
        exclude: ['**/__tests__/**', '**/*.test.ts', 'src/main.ts'],
        thresholds: {
          lines: 50,
          functions: 48,
        },
      },
    },
  }),
);
