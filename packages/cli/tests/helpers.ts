import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';
import { run } from '../src/cli.ts';

/** 別案件に見立てた一時フォルダを作る。React と型定義は、このパッケージのものを参照する。 */
export function createApp(): string {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'letforge-test-'));
  symlinkSync(join(import.meta.dirname, '../node_modules'), join(dir, 'node_modules'), 'junction');
  writeFileSync(join(dir, 'package.json'), '{ "type": "module" }\n');
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** CLI を実行し、終了コードと出力を返す。 */
export function letforge(cwd: string, ...args: string[]) {
  const lines: string[] = [];
  const push = (text: string) => void lines.push(text);
  const code = run([...args, '--cwd', cwd], { log: push, warn: push });
  return { code, output: lines.join('\n') };
}
