import { readFileSync } from 'node:fs';
import { describe, readSources } from '@letforge/cli/registry';
import { llmsFiles } from '@letforge/cli/render';
import { shadcnFiles } from '@letforge/cli/shadcn';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** CLI の目録を、`letforge list` と同じ処理で作って画面に渡す。 */
function catalog(): Plugin {
  const id = 'virtual:letforge-catalog';
  return {
    name: 'letforge-catalog',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return;
      const pkg = readFileSync(new URL('../../packages/cli/package.json', import.meta.url), 'utf8');
      const sources = readSources();
      return `export const catalog = ${JSON.stringify(describe(sources))};
export const tokensCss = ${JSON.stringify(sources.get('trellislet/src/theme/tokens.css'))};
export const version = ${JSON.stringify(JSON.parse(pkg).version)};`;
    },
  };
}

/** AI 向けの文書（llms.txt と、部品ごとの Markdown）と、shadcn の CLI 用の部品を置く。 */
function data(): Plugin {
  return {
    name: 'letforge-data',
    apply: 'build',
    generateBundle() {
      const sources = readSources();
      for (const [fileName, source] of [...llmsFiles(sources), ...shadcnFiles(sources)]) this.emitFile({ type: 'asset', fileName, source });
    },
  };
}

export default defineConfig({
  // GitHub Pages のサブパスでも動くように相対パスで出力する
  base: './',
  plugins: [react(), catalog(), data()],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});
