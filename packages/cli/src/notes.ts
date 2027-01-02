/** つまずきやすい状況を見つけて、直し方を案内するための調べもの。ファイルは書き換えない。 */
import { FRAMEWORKS, type Framework } from './editor.ts';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { COMPONENTS } from '../../kit/src/core/components.ts';
import { collect } from './check.ts';
import { elementName, pascal } from './names.ts';
import { INDEX_NOTE, type AddRequest } from './plan.ts';
import { CONFIG_FILE, type Project } from './project.ts';

const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '');

/** 打ち間違いの距離。 */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length]!;
}

/** サーバーコンポーネントを使う仕組みが入っているか。 */
export function usesServerComponents(cwd: string): boolean {
  const manifest = read(join(cwd, 'package.json'));
  return ['next', 'waku', '@vitejs/plugin-rsc'].some((name) => manifest.includes(`"${name}":`));
}

/** shadcn の CLI などで先に置いた部品が、`'use client'` 付きか。付いていれば、それに合わせる。 */
export const hasDirective = (dir: string): boolean => read(join(dir, 'kit/react/context.ts')).startsWith("'use client'");

/** アプリが使っているフレームワーク。 */
export function frameworksOf(cwd: string): Framework[] {
  const manifest = read(join(cwd, 'package.json'));
  return FRAMEWORKS.filter((name) => manifest.includes(`"${name}":`));
}

/** 似た名前があれば「もしかして」を返す。なければ空文字。 */
export function similar(unknown: readonly string[], known: readonly string[]): string {
  const found = unknown.flatMap((name) => {
    const [best] = known.map((item) => ({ item, gap: distance(name.toLowerCase(), item) })).sort((a, b) => a.gap - b.gap);
    return best && best.gap <= Math.max(1, Math.floor(name.length / 4)) ? [best.item] : [];
  });
  return found.length > 0 ? `\nもしかして: ${[...new Set(found)].join(', ')}` : '';
}

/** 上のフォルダにある letforge.json。リポジトリの外までは探さない。 */
export function findParentProject(cwd: string): string | undefined {
  for (let dir = cwd; !existsSync(join(dir, '.git')) && dirname(dir) !== dir; ) {
    dir = dirname(dir);
    if (existsSync(join(dir, CONFIG_FILE))) return dir;
  }
  return undefined;
}

/** letforge.json だけがなくなっているか。書き出す前に調べる。 */
export const lostConfig = (cwd: string, dir: string): boolean => read(join(cwd, dir, 'index.ts')).replaceAll('\r\n', '\n').startsWith(INDEX_NOTE);

/** 整形ツールを使っていて、書き出し先が対象から外れていなければ、外し方を返す。 */
export function formatterNote(cwd: string, project: Project): string | undefined {
  const manifest = read(join(cwd, 'package.json'));
  const ignored = (file: string) => read(join(cwd, file)).split('\n').some((line) => {
    const path = line.trim().replace(/^\.?\/|\/(\*\*)?$/g, '');
    return path !== '' && (project.dir === path || project.dir.startsWith(`${path}/`));
  });
  const uses = (...names: string[]) => names.some((name) => manifest.includes(`"${name}"`));
  const files: string[] = [];
  if (uses('prettier') && !ignored('.prettierignore')) files.push('.prettierignore');
  if (uses('@biomejs/biome', 'dprint', 'oxfmt')) files.push('整形ツールの設定');
  if (files.length === 0) return undefined;
  return `コピーしたファイルを整形すると「編集済み」になり、更新できなくなります。${files.join('と、')}で、次を対象から外してください:\n\n  ${project.dir}/\n  ${CONFIG_FILE}\n`;
}

/** 音やアイコンに対応しているのに、付いていない部品。 */
export function unwired(project: Project, names: readonly string[], kind: 'sound' | 'icons'): string[] {
  if (project.format === 'wc') return [];
  return names
    .filter((name) => {
      const { events, roles } = COMPONENTS[name as keyof typeof COMPONENTS];
      return (kind === 'sound' ? events : roles).length > 0 && !project.components[name as keyof typeof COMPONENTS]?.wired;
    })
    .sort();
}

/** そのコマンドに書いたもの自身のファイルか。ほかと共有するファイルは含めない。 */
export function ownedBy({ components, icons, extraIcons, animations, motion, inspector, sound }: AddRequest) {
  const own = new Set(
    components.flatMap((name) => {
      const file = pascal(name);
      return [`components/${file}.tsx`, `components/${file}.module.css`, `react-layer/${file}.tsx`, `react-layer/${file}.css`, `kit/react/${file}.tsx`, `web-components/${elementName(name)}.ts`];
    }),
  );
  const isAnimation = (path: string) => /^icons\/(?:animations|create-animation)/.test(path);
  return (path: string) =>
    own.has(path) ||
    ((icons || extraIcons.length > 0) && path.startsWith('icons/') && !isAnimation(path)) ||
    (animations.length > 0 && isAnimation(path)) ||
    (motion && (path.startsWith('motion/') || path === 'kit/react/Motion.tsx')) ||
    (inspector && path.startsWith('guidelines/')) ||
    (sound && path.startsWith('sound-engine/'));
}

/** 編集した index.ts に足りない行。 */
export function brokenIndex(cwd: string, project: Project, planned: string): string[] {
  const current = read(join(cwd, project.dir, 'index.ts'));
  return planned.split('\n').filter((line) => /^(?:export|import) .*'\.\//.test(line) && !current.includes(line));
}

/** `letforge guide --write` で書き込んだファイル。 */
export const hasGuide = (cwd: string): string | undefined =>
  ['AGENTS.md', 'CLAUDE.md', '.github/copilot-instructions.md'].find((file) => read(join(cwd, file)).includes('<!-- letforge:begin'));

export interface Usage {
  path: string;
  names: string[];
}

/** 外したものを、まだ使っている場所。コメントや文字列の中までは見分けない。 */
export function usages(
  cwd: string,
  project: Project,
  { components, icons, animations }: { components: readonly string[]; icons: readonly string[]; animations: readonly string[] },
): Usage[] {
  const react = project.format !== 'wc';
  const tests = [
    ...components.map((name) => {
      const tag = react ? pascal(name) : elementName(name as keyof typeof COMPONENTS);
      return { name: tag, pattern: new RegExp(name === 'toast' && react ? '\\b(?:ToastProvider|useToast)\\b' : `<${tag}(?![\\w-])`) };
    }),
    ...icons.map((name) => (react ? { name: `${pascal(name)}Icon`, pattern: new RegExp(`\\b${pascal(name)}Icon\\b`) } : { name, pattern: new RegExp(`<lf-icon[^>]*\\bname=["']${name}["']`) })),
    ...animations.map((name) => (react ? { name: `${pascal(name)}Animation`, pattern: new RegExp(`\\b${pascal(name)}Animation\\b`) } : { name, pattern: new RegExp(`renderAnimation\\(\\s*["']${name}["']`) })),
  ];
  return collect(cwd, [project.dir]).flatMap(({ path, text }) => {
    const names = tests.filter(({ pattern }) => pattern.test(text)).map(({ name }) => name);
    return names.length > 0 ? [{ path, names }] : [];
  });
}
