/** npm パッケージとして使うプロジェクトのための処理。コピーで使うプロジェクトは project.ts が受け持つ。 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import type { ComponentName } from '../../kit/src/core/components.ts';
import { PRESET_NAMES, type PresetName } from '../../kit/src/core/presets.ts';
import { collect } from './check.ts';
import { COMPONENT_NAMES, pascal } from './names.ts';
import { clientDirective, plan, type Sources } from './plan.ts';
import { CONFIG_FILE, createProject, DEFAULT_DIR, inspectFiles, readCheck, UsageError, type CheckConfig, type Project } from './project.ts';

/** パッケージで使うプロジェクトの設定。letforge.json は任意で、`preset` と `check` だけを読む。 */
export interface PackageProject {
  preset: PresetName;
  /** Web Components 版だけを使っているか。 */
  elements: boolean;
  check?: CheckConfig;
}

function readJson(path: string): Record<string, unknown> | null {
  if (!existsSync(path)) return null;
  try {
    const data: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null; // 壊れているときの案内は、それぞれを使う処理に任せる
  }
}

/** アプリの依存に入っているか。`devDependencies` だけなら、CLI の版をそろえるために入れたものとみなす。 */
export function dependsOnPackage(cwd: string): boolean {
  const dependencies = readJson(join(cwd, 'package.json'))?.dependencies;
  return typeof dependencies === 'object' && dependencies !== null && Object.hasOwn(dependencies, 'letforge');
}

/** パッケージとして使っているプロジェクトなら、その設定を返す。コピーで使っているなら `null`。 */
export function readPackageProject(cwd: string): PackageProject | null {
  if (!dependsOnPackage(cwd)) return null;
  const path = join(cwd, CONFIG_FILE);
  const config = readJson(path);
  if (existsSync(path) && (!config || 'format' in config || 'files' in config)) return null;
  const { preset = 'minimal', check } = config ?? {};
  const broken = (reason: string) => new UsageError(`${CONFIG_FILE} を読み込めません: ${reason}`);
  if (!PRESET_NAMES.includes(preset as PresetName)) throw broken('preset が正しくありません');
  const imports = collect(cwd, []).map(({ text }) => text);
  const uses = (name: string) => imports.some((text) => new RegExp(`['"]letforge/${name}['"]`).test(text));
  return {
    preset: preset as PresetName,
    elements: uses('elements') && !uses('react'),
    ...(check !== undefined && { check: readCheck(check, broken) }),
  };
}

/** 依存に書いてある、Letforge が配っている tarball の URL。npm の版や、手元のファイルなら `undefined`。 */
export function packageUrl(cwd: string): { url: string; version: string | undefined } | undefined {
  const url = (readJson(join(cwd, 'package.json'))?.dependencies as Record<string, unknown> | undefined)?.letforge;
  const match = typeof url === 'string' && url.match(/^https:\/\/(?:nagatani\.github\.io|github\.com\/Nagatani)\/Letforge\/(?:\S+\/)?letforge(?:-(\d+\.\d+\.\d+))?\.tgz$/);
  return match ? { url: url as string, version: match[1] } : undefined;
}

/** package.json の URL だけを置き換える。書式やほかの内容は変えない。 */
export function replacePackageUrl(cwd: string, from: string, to: string): void {
  const path = join(cwd, 'package.json');
  writeFileSync(path, readFileSync(path, 'utf8').replaceAll(JSON.stringify(from), JSON.stringify(to)));
}

const IMPORT = /(\bfrom\s+|\bimport\s+)(['"])(\.[^'"]+)\2/g;

interface Ejected {
  /** `import` するときのファイル名。 */
  entry: string;
  /** 書き出し先からの相対パス → 内容。 */
  files: Map<string, string>;
  /** 取り出した部品が公開している名前。 */
  values: string[];
  types: string[];
}

/**
 * コピーした形の部品（`components/Card.tsx` など）を、共通の処理はパッケージから読み込む形に直す。
 * 音やアイコンを付ける部品では、付ける側を `Button.tsx`、見た目の側を `ButtonBase.tsx` にする。
 */
function detach(name: ComponentName, wired: boolean, read: (path: string) => string | undefined, useClient: boolean): Ejected {
  const file = pascal(name);
  const visual = `components/${file}.tsx`;
  const style = `components/${file}.module.css`;
  const targets = new Map([
    [visual, wired ? `${file}Base.tsx` : `${file}.tsx`],
    [style, `${file}.module.css`],
    ...(wired ? [[`kit/react/${file}.tsx`, `${file}.tsx`] as const] : []),
  ]);
  const files = new Map<string, string>();
  for (const [from, to] of targets) {
    const source = read(from);
    if (source === undefined) continue; // IconButton には自分の CSS がない
    const code = source.replace(IMPORT, (_, keyword: string, quote: string, specifier: string) => {
      const path = posix.join(posix.dirname(from), specifier);
      const own = targets.get(path) ?? targets.get(`${path}.tsx`);
      if (own) return `${keyword}${quote}./${own.replace(/\.tsx$/, '')}${quote}`;
      // 書き出し先の外にある、自分のファイル
      if (path.startsWith('../')) return `${keyword}${quote}${path}${quote}`;
      return `${keyword}${quote}letforge/internal/${path.replace(/^components\//, 'react-layer/')}${quote}`;
    });
    files.set(to, useClient && to.endsWith('.tsx') && !/^['"]use client/.test(code) ? clientDirective(to, code) + code : code);
  }
  const main = files.get(`${file}.tsx`)!;
  const names = (pattern: RegExp) => [...main.matchAll(pattern)].flatMap((match) => match[1]!.split(',').map((item) => item.trim()).filter(Boolean));
  return {
    entry: file,
    files,
    values: names(/^export (?:function|const|class) (\w+)/gm).concat(names(/^export \{([^}]*)\}/gm)),
    types: names(/^export (?:interface|type) (\w+)/gm).concat(names(/^export type \{([^}]*)\}/gm)),
  };
}

/** パッケージの部品を、自分のファイルとして取り出す。 */
export function eject(sources: Sources, name: ComponentName, useClient: boolean): Ejected {
  const wired = sources.has(`kit/src/react/${pascal(name)}.tsx`);
  const files = plan(sources, { ...createProject(DEFAULT_DIR, 'react-modules', 'minimal'), components: { [name]: { wired } } });
  return detach(name, wired, (path) => files.get(path), useClient);
}

export interface EjectResult {
  created: string[];
  updated: string[];
  kept: string[];
}

export function writeEjected(cwd: string, files: ReadonlyMap<string, string>, { force = false, dryRun = false } = {}): EjectResult {
  const result: EjectResult = { created: [], updated: [], kept: [] };
  for (const [name, code] of files) {
    const path = `${DEFAULT_DIR}/${name}`;
    const target = join(cwd, path);
    if (existsSync(target)) {
      if (readFileSync(target, 'utf8').replaceAll('\r\n', '\n') === code) continue;
      if (!force) {
        result.kept.push(path);
        continue;
      }
      result.updated.push(path);
    } else result.created.push(path);
    if (dryRun) continue;
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, code);
  }
  return result;
}

const BRIDGE_NOTE = '// letforge パッケージへの橋渡し。これまでどおり、ここから読み込める。新しく書くコードでは、letforge/react などから直接読み込んでもよい。\n';

/** コピーしていたファイルの代わりに置く、パッケージへの橋渡し。読み込む場所が変わらないので、利用者のコードは直さなくてよい。 */
function bridge(project: Project, ejected: readonly Ejected[]): Map<string, string> {
  const { format, preset, sound, icons, animations, motion, inspector, storageKey, useClient } = project;
  const files = new Map<string, string>();
  files.set('theme/tokens.css', `@import 'letforge/${format === 'wc' ? 'tokens' : 'styles'}.css';\n`);
  files.set('theme/base.css', "@import 'letforge/base.css';\n");
  if (inspector) files.set('guidelines/inspector.ts', "export * from 'letforge/inspector';\n");
  if (format === 'wc') {
    const options = [`initial: { preset: '${preset}' }`, storageKey && `storageKey: '${storageKey}'`, sound && 'engine: sounds'].filter(Boolean).join(', ');
    files.set(
      'index.ts',
      `${BRIDGE_NOTE}import { ${motion && sound ? 'createSoundMotion, ' : ''}startLetforge } from 'letforge/elements';
${sound ? "import { sounds } from 'letforge/sound';\n" : ''}
export * from 'letforge/elements';
${motion ? "export * from 'letforge/motion';\n" : ''}
/** 読み込むと、ページ全体の tl-* 要素にテーマ・音・アイコンの連動が付く。 */
export const letforge = startLetforge({ ${options} });
${motion && sound ? '\n/** 動きと、拍の合う音を同時に出す。 */\nexport const animateWithSound = createSoundMotion(letforge);\n' : ''}`,
    );
    return files;
  }
  if (sound) {
    files.set(
      'provider.tsx',
      `${useClient ? "'use client';\n\n" : ''}import { LetforgeProvider as Provider, type LetforgeProviderProps } from 'letforge/react';
import { sounds } from 'letforge/sound';

/** 効果音を鳴らせるようにした LetforgeProvider。 */
export function LetforgeProvider(props: LetforgeProviderProps) {
  return <Provider engine={sounds} {...props} />;
}
`,
    );
  }
  // 名前を書いて公開したものは、`export *` の同じ名前より優先される
  const own = ejected.flatMap(({ entry, values, types }) => {
    const from = `'./${entry}'`;
    return [values.length > 0 && `export { ${values.join(', ')} } from ${from};\n`, types.length > 0 && `export type { ${types.join(', ')} } from ${from};\n`].filter(Boolean);
  });
  files.set(
    'index.ts',
    [
      BRIDGE_NOTE,
      "export * from 'letforge/react';\n",
      icons.length > 0 && "export * from 'letforge/icons';\n",
      animations.length > 0 && "export * from 'letforge/animations';\n",
      motion && "export * from 'letforge/motion';\n",
      sound && "export { LetforgeProvider } from './provider';\n",
      ...own,
    ]
      .filter(Boolean)
      .join(''),
  );
  for (const { files: parts } of ejected) for (const [path, code] of parts) files.set(path, code);
  return files;
}

export interface Migration {
  /** 置き換える前に消すファイル。 */
  remove: string[];
  files: Map<string, string>;
  /** 変更を残したまま、自分のファイルとして取り出す部品。 */
  ejected: ComponentName[];
  /** 引き継げない変更があるファイル。 */
  blocked: string[];
  /** 置き換えると読み込めなくなる場所。 */
  broken: Array<{ path: string; specifier: string }>;
}

/** コピーで使っているプロジェクトを、パッケージに切り替える計画を立てる。何も書き換えない。 */
export function planMigration(cwd: string, project: Project): Migration {
  const read = (path: string) => {
    const target = join(cwd, project.dir, path);
    return existsSync(target) ? readFileSync(target, 'utf8').replaceAll('\r\n', '\n') : undefined;
  };
  const edited = inspectFiles(cwd, project).edited;
  // CSS Modules 版はクラス名が重ならないので、手を入れた部品だけをそのまま残せる
  const owners = new Map<string, ComponentName>();
  if (project.format === 'react-modules') {
    for (const name of COMPONENT_NAMES) {
      if (!Object.hasOwn(project.components, name)) continue;
      for (const path of [`components/${pascal(name)}.tsx`, `components/${pascal(name)}.module.css`, `kit/react/${pascal(name)}.tsx`]) owners.set(path, name);
    }
  }
  const ejected = [...new Set(edited.flatMap((path) => owners.get(path) ?? []))];
  const parts = ejected.map((name) => detach(name, project.components[name]!.wired, read, project.useClient === true));
  const files = bridge(project, parts);

  const root = posix.normalize(project.dir.replaceAll('\\', '/'));
  const known = (path: string) => ['', '.ts', '.tsx', '/index.ts'].some((end) => files.has(`${path}${end}`) || (!Object.hasOwn(project.files, `${path}${end}`) && read(`${path}${end}`) !== undefined));
  const broken = collect(cwd, [project.dir]).flatMap(({ path, text }) =>
    [...text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)(['"])([^'"\n]+)\1/g)].flatMap(([, , specifier]) => {
      const target = specifier!.startsWith('.') ? posix.relative(root, posix.join(posix.dirname(path), specifier!)) : specifier!.split(`/${posix.basename(root)}/`)[1];
      if (target === undefined || target === '' || target.startsWith('..') || (!specifier!.startsWith('.') && !/^[@~#]/.test(specifier!))) return [];
      return known(target.replace(/\.[jt]sx?$/, '')) || known(target) ? [] : [{ path, specifier: specifier! }];
    }),
  );
  return { remove: Object.keys(project.files), files, ejected, blocked: edited.filter((path) => !owners.has(path)), broken };
}

/** 計画どおりに置き換える。letforge.json には、規則の検査に使う設定だけを残す。 */
export function applyMigration(cwd: string, project: Project, { remove, files }: Migration): void {
  const root = join(cwd, project.dir);
  for (const name of remove) rmSync(join(root, name), { force: true });
  for (const [name, code] of files) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    writeFileSync(join(root, name), code);
  }
  const clean = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) if (entry.isDirectory()) clean(join(dir, entry.name));
    if (dir !== root && readdirSync(dir).length === 0) rmdirSync(dir);
  };
  clean(root);
  const { preset, check } = project;
  writeFileSync(join(cwd, CONFIG_FILE), `${JSON.stringify({ preset, ...(check && { check }) }, null, 2)}\n`);
}
