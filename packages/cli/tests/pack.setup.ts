/** 配布する tarball を 1 度だけ作り、パッケージのテストで使い回す。 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    /** 展開した letforge パッケージ。 */
    packed: string;
  }
}

export default function setup(project: TestProject) {
  const dir = mkdtempSync(join(realpathSync(tmpdir()), 'letforge-packed-'));
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', join(import.meta.dirname, '../scripts/pack.ts'), dir], { stdio: ['ignore', 'ignore', 'inherit'] });
  execFileSync('tar', ['-xzf', 'letforge.tgz'], { cwd: dir });
  project.provide('packed', join(dir, 'package'));
  return () => rmSync(dir, { recursive: true, force: true });
}
