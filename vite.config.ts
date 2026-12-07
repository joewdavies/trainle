import { preact } from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/trainle/',
  plugins: [preact()],
  test: { include: ['src/**/*.test.ts'] },
});
