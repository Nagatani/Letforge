import { execFile } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { inject, onTestFinished } from 'vitest';
import { run } from '../src/cli.ts';
import type { Render } from '../src/merge.ts';

/** 別案件に見立てた一時フォルダを作る。React と型定義は、このパッケージのものを参照する。 */
export function createApp(): string {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'letforge-test-'));
  symlinkSync(join(import.meta.dirname, '../node_modules'), join(dir, 'node_modules'), 'junction');
  writeFileSync(join(dir, 'package.json'), '{ "type": "module" }\n');
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** CLI を実行し、終了コードと出力を返す。 */
export const letforge = (cwd: string, ...args: string[]) => letforgeWith(() => undefined, cwd, ...args);

/** 前の版の取得を `render` に置き換えて実行する。テストでは通信しない。 */
export function letforgeWith(render: Render, cwd: string, ...args: string[]) {
  const lines: string[] = [];
  const push = (text: string) => void lines.push(text);
  const code = run([...args, '--cwd', cwd], { log: push, warn: push }, render);
  return { code, output: lines.join('\n') };
}

const MODULES = join(import.meta.dirname, '../node_modules');

/** letforge を npm から入れたプロジェクトに見立てた一時フォルダを作る。 */
export function createPackageApp(files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'letforge-app-'));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const names = readdirSync(MODULES).flatMap((name) => (name.startsWith('.') ? [] : name.startsWith('@') ? readdirSync(join(MODULES, name)).map((item) => `${name}/${item}`) : [name]));
  for (const name of names) {
    const target = join(dir, 'node_modules', name);
    mkdirSync(dirname(target), { recursive: true });
    symlinkSync(realpathSync(join(MODULES, name)), target, 'junction');
  }
  // リンクにすると、React をこのリポジトリから探してしまい、実際の置き方と変わる
  cpSync(inject('packed'), join(dir, 'node_modules/letforge'), { recursive: true });
  write(dir, { 'package.json': JSON.stringify({ type: 'module', dependencies: { letforge: '*' } }), ...files });
  return dir;
}

export function write(dir: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
}

// Vite のひな型相当に、厳しめの指定を加えたもの
const STRICT = {
  target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', types: ['vite/client'],
  strict: true, noUnusedLocals: true, noUnusedParameters: true, noUncheckedIndexedAccess: true, noUncheckedSideEffectImports: true, exactOptionalPropertyTypes: true,
  noImplicitReturns: true, noImplicitOverride: true, verbatimModuleSyntax: true, erasableSyntaxOnly: true, skipLibCheck: true, noEmit: true,
};

/** 別プロジェクトとして型検査し、誤りの出力を返す。なければ空文字。 */
export async function typecheck(dir: string, options: Record<string, unknown> = {}): Promise<string> {
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { ...STRICT, ...options }, include: ['src'] }));
  try {
    await promisify(execFile)(process.execPath, [join(MODULES, 'typescript/bin/tsc'), '-p', dir], { cwd: dir });
    return '';
  } catch (error) {
    return (error as { stdout: string }).stdout || String(error);
  }
}
