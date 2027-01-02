/**
 * 配布用の tarball を作る。`npx <tarball の URL>` でそのまま実行できる。
 *
 *   node scripts/pack.ts [出力先]     既定は dist/
 *
 * 中身は、import して使う部分（dist/）、型を取り除いた CLI（build/）、コピーの原本（registry/）。
 * build/ と registry/ は、packages/ からの相対位置を保つ。npm に公開するのも、この tarball。
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { SOURCE_DIRS } from '../src/registry.ts';
import { buildLibrary, LIBRARY_EXPORTS, LIBRARY_SIDE_EFFECTS } from './library.ts';

const packages = join(import.meta.dirname, '../..');
const out = resolve(process.argv[2] ?? join(import.meta.dirname, '../dist'));
const { version, license } = JSON.parse(readFileSync(join(packages, 'cli/package.json'), 'utf8'));

const stage = mkdtempSync(join(tmpdir(), 'letforge-pack-'));
try {
  // CLI 本体：bin.ts から import をたどり、必要なファイルだけを JavaScript にする
  const queue = new Set([join(packages, 'cli/src/bin.ts')]);
  for (const path of queue) {
    const code = stripTypeScriptTypes(readFileSync(path, 'utf8')).replace(
      /(from\s+')(\.[^']+)\.ts'/g,
      (_, keyword: string, specifier: string) => {
        queue.add(join(dirname(path), `${specifier}.ts`));
        return `${keyword}${specifier}.js'`;
      },
    );
    const target = join(stage, 'build', relative(packages, path).replace(/\.ts$/, '.js'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, code.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n'));
  }
  for (const dir of SOURCE_DIRS) cpSync(join(packages, dir), join(stage, 'registry', dir), { recursive: true });
  buildLibrary(join(stage, 'dist'));
  for (const [from, to] of [['cli/NPM.md', 'README.md'], ['../CHANGELOG.md', 'CHANGELOG.md'], ['../LICENSE', 'LICENSE']] as const) {
    cpSync(join(packages, from), join(stage, to));
  }
  writeFileSync(
    join(stage, 'package.json'),
    JSON.stringify(
      {
        name: 'letforge',
        version,
        description: 'UI・アイコン・効果音が連動するデザインシステム。React と Web Components で使え、必要な部品だけのコピーもできる',
        keywords: ['design-system', 'react', 'web-components', 'ui', 'icons', 'sound-effects', 'japanese'],
        license,
        homepage: 'https://nagatani.github.io/Letforge/',
        bugs: 'https://github.com/Nagatani/Letforge/issues',
        repository: { type: 'git', url: 'git+https://github.com/Nagatani/Letforge.git', directory: 'packages/cli' },
        type: 'module',
        exports: LIBRARY_EXPORTS,
        sideEffects: LIBRARY_SIDE_EFFECTS,
        // エディタが、属性の候補を出すのに使う
        customElements: './dist/editor/custom-elements.json',
        'web-types': './dist/editor/web-types.json',
        // CLI や Web Components だけで使う人には、React を求めない
        peerDependencies: { react: '>=19', 'react-dom': '>=19' },
        peerDependenciesMeta: { react: { optional: true }, 'react-dom': { optional: true } },
        bin: { letforge: 'build/cli/src/bin.js' },
        engines: { node: '>=22' },
      },
      null,
      2,
    ),
  );

  mkdirSync(out, { recursive: true });
  // Windows の npm は npm.cmd なので、シェルを通して呼ぶ。引数はすべて JSON.stringify で囲む
  execFileSync(`npm pack --silent --pack-destination ${JSON.stringify(out)}`, { cwd: stage, shell: true });
  // 版を上げても変わらない URL。CI や、AI 向けの指示書から使う
  copyFileSync(join(out, `letforge-${version}.tgz`), join(out, 'letforge.tgz'));
  console.log(`letforge-${version}.tgz を ${relative(process.cwd(), out) || '.'} に作成しました`);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
