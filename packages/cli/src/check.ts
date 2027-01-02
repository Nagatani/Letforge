/** `letforge check` と `letforge guide`。規則と検査は Trellislet の guidelines にあり、ここではファイルの読み書きだけを受け持つ。 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { check, renderGuide, RULES, type Finding, type SourceFile } from '../../trellislet/src/guidelines/index.ts';
import { COMPONENT_NAMES, pascal } from './names.ts';
import { checkDir, DEFAULT_DIR, UsageError, type Project } from './project.ts';

const SOURCE = /\.(?:css|scss|less|[cm]?[jt]sx?|html?|vue|svelte|astro)$/;
const EXCLUDED = /(?:\.d\.[cm]?ts|\.min\.\w+|\.(?:test|spec|stories)\.\w+|\.config\.\w+)$/;
/** 自分で書いたコードではないもの、画面にならないもの。ほかは letforge.json の check.ignore で指定する。 */
const EXCLUDED_DIRS = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'vendor', '__tests__']);
const MAX_SIZE = 1_000_000;

export function collect(cwd: string, skip: readonly string[]): SourceFile[] {
  const files: SourceFile[] = [];
  const skipped = (path: string) => skip.some((item) => path === item || path.startsWith(`${item}/`));
  const walk = (dir: string) => {
    const entries = readdirSync(join(cwd, dir), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      const path = dir ? `${dir}/${entry.name}` : entry.name;
      if (entry.name.startsWith('.') || skipped(path)) continue;
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) walk(path);
      } else if (entry.isFile() && SOURCE.test(entry.name) && !EXCLUDED.test(entry.name) && statSync(join(cwd, path)).size <= MAX_SIZE) {
        files.push({ path, text: readFileSync(join(cwd, path), 'utf8').replaceAll('\r\n', '\n') });
      }
    }
  };
  walk('');
  return files;
}

/** 部品の import かどうか。相対パスは実際の場所で、`@/` などの別名は書き出し先のフォルダ名で見分ける。 */
function libraryTest(cwd: string, dir: string) {
  const root = join(cwd, dir);
  const name = dir.split('/').at(-1)!;
  return (specifier: string, path: string) => {
    if (specifier.startsWith('.')) {
      const target = relative(root, resolve(cwd, dirname(path), specifier)).replaceAll('\\', '/');
      return !target.startsWith('..');
    }
    return specifier.split('/').slice(1).includes(name) || /^(?:trellislet|@letforge\/kit|letforge)(?:\/|$)/.test(specifier);
  };
}

export interface CheckResult {
  findings: Finding[];
  /** 調べたファイルの数。 */
  checked: number;
}

/** 検査と指示書に要る設定。コピーで使うときは letforge.json、パッケージで使うときは package.ts が用意する。 */
export type CheckTarget = Pick<Project, 'dir' | 'format' | 'preset' | 'check' | 'components'> & { packaged?: boolean };

export function checkProject(cwd: string, project: CheckTarget | null, originalTokens: string, targets: readonly string[] = []): CheckResult {
  const dir = project?.dir ?? DEFAULT_DIR;
  const { ignore = [], off = {}, modes } = project?.check ?? {};
  const files = collect(cwd, [dir, ...ignore]);
  const tokensPath = `${dir}/theme/tokens.css`;
  // パッケージで使うときは、手元に原本がない
  const installed = !project?.packaged && existsSync(join(cwd, tokensPath));
  const tokens = { path: tokensPath, text: installed ? readFileSync(join(cwd, tokensPath), 'utf8').replaceAll('\r\n', '\n') : originalTokens };

  const paths = targets.map((target) => {
    const path = relative(cwd, resolve(cwd, target)).replaceAll('\\', '/');
    if (path.startsWith('..') || !existsSync(join(cwd, path))) throw new UsageError(`調べる対象がありません: ${target}`);
    return path;
  });
  const selected = (path: string) => paths.length === 0 || paths.some((item) => item === '' || path === item || path.startsWith(`${item}/`));

  // 対象を絞っても、トークンの宣言や上書きはほかのファイルにあるので、全体を読んでから結果を絞る
  const findings = check({
    files,
    tokens,
    theme: project?.preset ?? 'minimal',
    elements: project?.format === 'wc',
    isLibrary: libraryTest(cwd, dir),
    off: Object.keys(off) as Array<keyof typeof off>,
    ...(modes && { modes }),
  }).filter(({ path }) => selected(path));
  return { findings, checked: files.filter(({ path }) => selected(path)).length };
}

export const LEVELS = { error: '必須', warn: '推奨' } as const;

export function formatFindings({ findings, checked }: CheckResult): string {
  if (checked === 0) return '調べるファイルがありません。--cwd か、letforge.json の check.ignore を確かめてください。';
  const count = (level: Finding['level']) => findings.filter((item) => item.level === level).length;
  if (findings.length === 0) return `問題は見つかりませんでした（${checked} ファイル）`;
  const lines: string[] = [];
  let current = '';
  for (const { path, line, column, level, rule, message, hint } of findings) {
    if (path !== current) lines.push(...(current ? [''] : []), path);
    current = path;
    lines.push(`  ${line}:${column}  ${LEVELS[level]}  ${message}  [${rule}]`);
    if (hint) lines.push(`      → ${hint}`);
  }
  lines.push('', '理由と根拠');
  for (const rule of new Set(findings.map((item) => item.rule))) {
    const { title, why, ref } = RULES[rule];
    lines.push(`  ${rule}：${title}。${why}`, `      ${ref.label} ${ref.url}`);
  }
  lines.push('', `必須 ${count('error')}、推奨 ${count('warn')}（${checked} ファイル）`);
  return lines.join('\n');
}

export function guideFor(project: CheckTarget, runner: string): string {
  return renderGuide({
    // 名前の表記（kebab-case）を、React 版の名前にそろえる
    installed: COMPONENT_NAMES.filter((name) => Object.hasOwn(project.components, name)).map(pascal),
    elements: project.format === 'wc',
    dir: project.packaged ? `letforge/${project.format === 'wc' ? 'elements' : 'react'}` : project.dir,
    theme: project.preset,
    checkCommand: `${runner} check`,
    addCommand: `${runner} add`,
  });
}

const BEGIN = '<!-- letforge:begin この範囲は letforge guide --write が書き換えます -->';
const END = '<!-- letforge:end -->';

/** 指示書を書き込む。既にあるファイルでは、印で囲んだ範囲だけを置き換え、ほかの文章には触れない。 */
export function writeGuide(cwd: string, file: string, guide: string): 'created' | 'updated' | 'same' {
  const path = join(cwd, checkDir(cwd, file, '--write'));
  if (!/\.(?:md|mdc|markdown|txt)$/.test(path)) throw new UsageError(`--write には Markdown のファイルを指定してください: ${file}`);
  if (!existsSync(dirname(path))) throw new UsageError(`フォルダがありません: ${relative(cwd, dirname(path))}`);
  const block = `${BEGIN}\n\n${guide.trim()}\n\n${END}`;
  if (!existsSync(path)) {
    writeFileSync(path, `${block}\n`);
    return 'created';
  }
  const raw = readFileSync(path, 'utf8');
  const current = raw.replaceAll('\r\n', '\n');
  const begin = current.indexOf('<!-- letforge:begin');
  const end = current.indexOf(END);
  if ((begin < 0) !== (end < 0) || end < begin) {
    throw new UsageError(`${file} の「letforge:begin」と「letforge:end」の印が、対になっていません。直してからもう一度実行してください`);
  }
  const next = begin < 0
    ? `${current.trimEnd()}${current.trim() ? '\n\n' : ''}${block}\n`
    : current.slice(0, begin) + block + current.slice(end + END.length);
  if (next === current) return 'same';
  writeFileSync(path, raw.includes('\r\n') ? next.replaceAll('\n', '\r\n') : next);
  return 'updated';
}
