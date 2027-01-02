/** `letforge check` と `letforge guide`。規則と検査は Trellislet の guidelines にあり、ここではファイルの読み書きだけを受け持つ。 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { applyEdits, check, renderGuide, RULES, type Deprecation, type Edit, type Finding, type SourceFile } from '../../trellislet/src/guidelines/index.ts';
import { COMPONENT_NAMES, pascal } from './names.ts';
import { checkDir, DEFAULT_DIR, UsageError, type Project } from './project.ts';
import { VERSION } from './version.ts';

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
  /** `--baseline` の記録にあり、省いた指摘の数。 */
  known?: number;
  /** 記録にあるのに、もう見つからない指摘の数。 */
  gone?: number;
}

/** 検査と指示書に要る設定。コピーで使うときは letforge.json、パッケージで使うときは package.ts が用意する。 */
export type CheckTarget = Pick<Project, 'dir' | 'format' | 'preset' | 'check' | 'components'> & { packaged?: boolean };

export function checkProject(cwd: string, project: CheckTarget | null, originalTokens: string, targets: readonly string[] = [], deprecations?: readonly Deprecation[]): CheckResult {
  const dir = project?.dir ?? DEFAULT_DIR;
  const { ignore = [], off = {}, modes, terms } = project?.check ?? {};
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
    ...(terms && { terms }),
    ...(deprecations && { deprecations }),
  }).filter(({ path }) => selected(path));
  return { findings, checked: files.filter(({ path }) => selected(path)).length };
}

// ---------- 自動で直す ----------

/** 直せる指摘を、ファイルごとにまとめて当てはめる。`near` なら、近い値への置き換えもする。書き込みはしない。 */
export function planFixes(cwd: string, findings: readonly Finding[], near = false): Map<string, { before: string; after: string }> {
  const files = new Map<string, Edit[]>();
  for (const { path, edits = [] } of findings) {
    const own = edits.filter(({ exact }) => exact || near);
    if (own.length > 0) files.set(path, [...(files.get(path) ?? []), ...own]);
  }
  return new Map(
    [...files].map(([path, edits]) => {
      const before = readFileSync(join(cwd, path), 'utf8').replaceAll('\r\n', '\n');
      return [path, { before, after: applyEdits(before, edits) }];
    }),
  );
}

/** 直した内容を書き込む。改行の種類は、元のファイルに合わせる。 */
export function writeFixes(cwd: string, fixes: ReturnType<typeof planFixes>): void {
  for (const [path, { after }] of fixes) {
    const crlf = readFileSync(join(cwd, path), 'utf8').includes('\r\n');
    writeFileSync(join(cwd, path), crlf ? after.replaceAll('\n', '\r\n') : after);
  }
}

// ---------- 今ある指摘の記録 ----------

export const BASELINE_FILE = 'letforge-baseline.json';

/** 行が増減しても同じ指摘と分かるよう、行番号ではなく行の内容で見分ける。 */
function fingerprints(cwd: string, findings: readonly Finding[]): string[] {
  const lines = new Map<string, string[]>();
  return findings.map(({ path, line, rule }) => {
    if (!lines.has(path)) lines.set(path, existsSync(join(cwd, path)) ? readFileSync(join(cwd, path), 'utf8').split(/\r?\n/) : []);
    const text = lines.get(path)![line - 1]?.trim() ?? '';
    return `${path} ${rule} ${createHash('sha256').update(text).digest('hex').slice(0, 12)}`;
  });
}

const count = (keys: readonly string[]): Record<string, number> => {
  const result: Record<string, number> = {};
  for (const key of keys.toSorted()) result[key] = (result[key] ?? 0) + 1;
  return result;
};

export function writeBaseline(cwd: string, findings: readonly Finding[]): void {
  writeFileSync(join(cwd, BASELINE_FILE), `${JSON.stringify({ version: 1, findings: count(fingerprints(cwd, findings)) }, null, 2)}\n`);
}

/** 記録があれば、そこにある指摘を省く。 */
export function withoutKnown(cwd: string, result: CheckResult): CheckResult {
  const path = join(cwd, BASELINE_FILE);
  if (!existsSync(path)) return result;
  let left: Record<string, number>;
  try {
    const data = JSON.parse(readFileSync(path, 'utf8')) as { version?: unknown; findings?: unknown };
    if (data.version !== 1 || typeof data.findings !== 'object' || data.findings === null) throw new Error();
    left = { ...(data.findings as Record<string, number>) };
  } catch {
    throw new UsageError(`${BASELINE_FILE} を読み込めません。letforge check --baseline で作り直してください`);
  }
  const keys = fingerprints(cwd, result.findings);
  const findings = result.findings.filter((_, index) => {
    const key = keys[index]!;
    if (!left[key]) return true;
    left[key] -= 1;
    return false;
  });
  return { ...result, findings, known: result.findings.length - findings.length, gone: Object.values(left).reduce((sum, value) => sum + value, 0) };
}

// ---------- 表示 ----------

export const LEVELS = { error: '必須', warn: '推奨' } as const;

export function formatFindings({ findings, checked, known = 0, gone = 0 }: CheckResult): string {
  if (checked === 0) return '調べるファイルがありません。--cwd か、letforge.json の check.ignore を確かめてください。';
  const count = (level: Finding['level']) => findings.filter((item) => item.level === level).length;
  const note = known > 0 ? `\n${BASELINE_FILE} に記録済みの ${known} 件は省きました。` : '';
  const fixed = gone > 0 ? `\n記録にある ${gone} 件は、もう見つかりません。letforge check --baseline で記録し直せます。` : '';
  if (findings.length === 0) return `${known > 0 ? '新しい問題' : '問題'}は見つかりませんでした（${checked} ファイル）${note}${fixed}`;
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
  lines.push('', `必須 ${count('error')}、推奨 ${count('warn')}（${checked} ファイル）${note}${fixed}`);
  const fixable = findings.filter(({ edits }) => edits?.some(({ exact }) => exact)).length;
  if (fixable > 0) lines.push(`このうち ${fixable} 件は、letforge check --fix で直せます。`);
  return lines.join('\n');
}

/** 1 件 1 行。エディタの「問題」の一覧に読み込ませる。 */
export const formatCompact = ({ findings }: CheckResult): string =>
  findings.map(({ path, line, column, level, rule, message, hint }) => `${path}:${line}:${column}: ${level === 'error' ? 'error' : 'warning'}: ${message}${hint ? ` ${hint}` : ''} [${rule}]`).join('\n');

/** GitHub Actions の注釈。PR の該当する行に出る。`prefix` はリポジトリの最上位からの場所。 */
export function formatGithub(result: CheckResult, prefix: string): string {
  const escape = (text: string) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
  const property = (text: string) => escape(text).replaceAll(':', '%3A').replaceAll(',', '%2C');
  const lines = result.findings.map(({ path, line, column, level, rule, message, hint }) =>
    `::${level === 'error' ? 'error' : 'warning'} file=${property(prefix + path)},line=${line},col=${column},title=${property(`${LEVELS[level]}：${RULES[rule].title}`)}::${escape(`${message}${hint ? `\n${hint}` : ''}`)}`);
  return [...lines, formatFindings(result)].join('\n');
}

/** コードの検査結果の共通形式。GitHub の Code scanning や、エディタの拡張が読む。 */
export function formatSarif({ findings }: CheckResult, prefix: string): string {
  const ids = [...new Set(findings.map(({ rule }) => rule))];
  return JSON.stringify(
    {
      $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
      version: '2.1.0',
      runs: [
        {
          tool: {
            driver: {
              name: 'letforge', version: VERSION, informationUri: 'https://github.com/Nagatani/Letforge',
              rules: ids.map((id) => ({
                id, shortDescription: { text: RULES[id].title }, fullDescription: { text: RULES[id].why }, help: { text: RULES[id].todo }, helpUri: RULES[id].ref.url,
              })),
            },
          },
          columnKind: 'utf16CodeUnits',
          results: findings.map(({ path, line, column, level, rule, message, hint }) => ({
            ruleId: rule, ruleIndex: ids.indexOf(rule), level: level === 'error' ? 'error' : 'warning', message: { text: hint ? `${message} ${hint}` : message },
            locations: [{ physicalLocation: { artifactLocation: { uri: encodeURI(prefix + path) }, region: { startLine: line, startColumn: column } } }],
          })),
        },
      ],
    },
    null,
    2,
  );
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
    ...(project.check?.terms && { terms: project.check.terms }),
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
