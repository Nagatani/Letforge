/**
 * 配布用の tarball を作る。`npx <tarball の URL>` でそのまま実行できる。
 *
 *   node scripts/pack.ts [出力先]     既定は dist/
 *
 * 中身は、型を取り除いた CLI（build/）と、コピーの原本（registry/）。どちらも packages/ からの相対位置を保つ。
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { SOURCE_DIRS } from '../src/registry.ts';

const packages = join(import.meta.dirname, '../..');
const out = resolve(process.argv[2] ?? join(import.meta.dirname, '../dist'));
const { version, description, license } = JSON.parse(readFileSync(join(packages, 'cli/package.json'), 'utf8'));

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
  for (const name of ['README.md', '../../LICENSE']) {
    cpSync(join(packages, 'cli', name), join(stage, name.replace('../../', '')));
  }
  writeFileSync(
    join(stage, 'package.json'),
    JSON.stringify(
      {
        name: 'letforge',
        version,
        description,
        license,
        repository: { type: 'git', url: 'git+https://github.com/Nagatani/Letforge.git', directory: 'packages/cli' },
        type: 'module',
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
