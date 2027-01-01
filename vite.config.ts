import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 900 },
  // Corridas inteiras simuladas passam de 5 s quando o computador está ocupado.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30000 },
});
