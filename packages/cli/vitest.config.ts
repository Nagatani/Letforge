import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 一時フォルダに書き出したファイルを、テストから読み込めるようにする
  server: { fs: { strict: false } },
  test: { globalSetup: ['tests/pack.setup.ts'], include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
});
