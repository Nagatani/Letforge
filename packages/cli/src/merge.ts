/** 編集したファイルに、新しい版の変更を合わせる。元の内容・自分の内容・新しい内容の 3 つを突き合わせる。 */
import { execFileSync, execSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { changesBetween } from './changes.ts';
import { releaseUrl } from './command.ts';
import { CONFIG_FILE, hash, type Project } from './project.ts';
import { isNewer, VERSION } from './version.ts';

const normalize = (text: string) => text.replaceAll('\r\n', '\n');

/** 前の版が書き出していた内容を返す。取得できなければ `undefined`。 */
export type Render = (version: string, project: Project) => ((name: string) => string | undefined) | undefined;

/** その版の CLI を取得し、一時フォルダに同じ構成で書き出させる。 */
export const renderRelease: Render = (version, { check: _check, skipped: _skipped, ...project }) => {
  const dir = mkdtempSync(join(tmpdir(), 'letforge-base-'));
  try {
    writeFileSync(join(dir, CONFIG_FILE), JSON.stringify({ ...project, version, files: {} }));
    // 版は数字と点だけ。Windows の npx は npx.cmd なので、シェルを通して呼ぶ
    execSync(`npx --yes ${releaseUrl(version)} update`, { cwd: dir, stdio: 'ignore', timeout: 120_000 });
    const files = new Map<string, string>();
    for (const name of Object.keys(project.files)) {
      const path = join(dir, project.dir, name);
      if (existsSync(path)) files.set(name, normalize(readFileSync(path, 'utf8')));
    }
    return (name) => files.get(name);
  } catch {
    return undefined; // 通信できない、またはその版にはない部品が入っている
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

/** Git の履歴から、ハッシュの合う内容を探す。 */
function fromHistory(cwd: string, path: string, recorded: string): string | undefined {
  const git = (...args: string[]) => execFileSync('git', ['--literal-pathspecs', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 2 ** 26 });
  try {
    for (const commit of git('log', '--format=%H', '--max-count=100', '--', path).split('\n').filter(Boolean)) {
      let text: string;
      try {
        text = normalize(git('show', `${commit}:./${path}`));
      } catch {
        continue; // このコミットで消した
      }
      if (hash(text) === recorded) return text;
    }
  } catch {
    // Git を使っていない
  }
  return undefined;
}

/**
 * 編集したファイルの、書き出したときの内容を集める。記録したハッシュと合うものだけを使うので、取り違えない。
 * 近いところ（この版、Git の履歴）から探し、なければ前の版を取得する。
 */
export function findBases(cwd: string, project: Project, names: readonly string[], current: ReadonlyMap<string, string>, render: Render): Map<string, string> {
  const bases = new Map<string, string>();
  const collect = (find: (name: string) => string | undefined) => {
    for (const name of names) {
      const text = bases.has(name) ? undefined : find(name);
      if (text !== undefined && hash(text) === project.files[name]) bases.set(name, text);
    }
  };
  collect((name) => current.get(name));
  collect((name) => fromHistory(cwd, `${project.dir}/${name}`, project.files[name]!));
  const { version, skipped = {} } = project;
  const known = names.flatMap((name) => skipped[name]?.base ?? []);
  // 0.22.2 までに残したファイルには、元の版の記録がないので、さかのぼって探す。Releases にあるのは 0.19.0 から
  const older = version ? changesBetween(undefined, version).map((change) => change.version) : [];
  for (const candidate of new Set([...known, ...(version ? [version] : []), ...older.slice(0, 5)])) {
    if (bases.size === names.length) break;
    if (candidate !== VERSION && !isNewer(candidate)) collect(render(candidate, project) ?? (() => undefined));
  }
  return bases;
}

export interface Merged {
  text: string;
  /** 同じ場所を両方で変えていて、印を付けたか。 */
  conflict: boolean;
}

/** 3 つの内容を合わせる。Git がなければ `undefined`。 */
export function mergeTexts(mine: string, base: string, next: string): Merged | undefined {
  const dir = mkdtempSync(join(tmpdir(), 'letforge-merge-'));
  try {
    for (const [name, text] of [['mine', mine], ['base', base], ['next', next]] as const) writeFileSync(join(dir, name), text);
    const result = spawnSync('git', ['merge-file', '-p', '-L', '自分の変更', '-L', '元の内容', '-L', `Letforge ${VERSION}`, 'mine', 'base', 'next'], { cwd: dir, encoding: 'utf8', maxBuffer: 2 ** 26 });
    // 終了コードは、ぶつかった場所の数。127 より多いときは 127、失敗は 128 以上
    if (result.status === null || result.status > 127) return undefined;
    return { text: result.stdout, conflict: result.status > 0 };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** 元の内容から新しい内容への変更を、差分の形で返す。 */
export function diffTexts(base: string, next: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'letforge-diff-'));
  try {
    writeFileSync(join(dir, 'a'), base);
    writeFileSync(join(dir, 'b'), next);
    const { stdout } = spawnSync('git', ['diff', '--no-index', '--no-color', '--no-ext-diff', 'a', 'b'], { cwd: dir, encoding: 'utf8', maxBuffer: 2 ** 26 });
    return (stdout ?? '').split('\n').slice(4).join('\n').trimEnd();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
