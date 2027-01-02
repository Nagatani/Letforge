/** 利用者向けの文書が、実物と食い違わないことを確かめる。 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAdd, run } from '../src/cli.ts';

const root = resolve(import.meta.dirname, '../../..');
const DOCS = [
  'README.md',
  'docs/README.md',
  'docs/cli.md',
  'docs/package.md',
  'docs/update.md',
  'packages/cli/NPM.md',
  'CONTRIBUTING.md',
  'CHANGELOG.md',
  'packages/cli/README.md',
  ...['glyphlet', 'trellislet', 'plucklet'].flatMap((name) => [`packages/${name}/README.md`, `packages/${name}/docs/usage.md`]),
];
const read = (path: string) => readFileSync(path, 'utf8');
const withoutCode = (text: string) => text.replace(/^ *```[\s\S]*?^ *```/gm, '');

/** GitHub が見出しに付ける id。 */
const slug = (heading: string) =>
  heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu, '')
    .replaceAll(' ', '-');
const anchors = (path: string) => [...withoutCode(read(path)).matchAll(/^#{1,6} (.+)$/gm)].map((match) => slug(match[1]!));

/** 4 つのリポジトリの中を指すリンクを、手元のファイルに直す。それ以外の URL は `undefined`。 */
function localPath(from: string, target: string): string | undefined {
  const [, repository, path] = target.match(/^https:\/\/github\.com\/Nagatani\/(\w+)\/blob\/main\/(.+)$/) ?? [];
  if (repository) return join(root, repository === 'Letforge' ? '' : `packages/${repository.toLowerCase()}`, path!);
  if (/^\w+:/.test(target)) return undefined;
  return target === '' ? from : resolve(dirname(from), target);
}

describe.each(DOCS)('%s', (name) => {
  const path = join(root, name);

  it('リンク先のファイルと見出しがある', () => {
    const broken = [...withoutCode(read(path)).matchAll(/\]\(([^)\s]+)\)/g)].flatMap(([, link]) => {
      const [target = '', anchor] = link!.split('#');
      const file = localPath(path, target);
      if (file === undefined) return [];
      if (!existsSync(file)) return [`${link}（${relative(root, file)} がない）`];
      return anchor && file.endsWith('.md') && !anchors(file).includes(decodeURIComponent(anchor)) ? [`${link}（見出しがない）`] : [];
    });
    expect(broken).toEqual([]);
  });

  it('CLI のコマンド例が、そのまま通る', () => {
    const blocks = [...read(path).matchAll(/^ *```sh\n([\s\S]*?)^ *```/gm)].map((match) => match[1]!);
    const commands = blocks
      .flatMap((block) => block.split('\n'))
      .map((line) => line.split(' #')[0]!.trim())
      .flatMap((line) => line.match(/^(?:(?:npx )?letforge|npx \S*letforge\S*\.tgz) (.+)$/)?.[1] ?? [])
      // 誤りの例として載せているもの
      .filter((command) => command !== 'add button --icons trash, bell');
    for (const command of commands) {
      const [verb, ...args] = command.split(/\s+/);
      expect(['init', 'add', 'update', 'automate', 'remove', 'status', 'list', 'check', 'guide', 'show', 'mcp', 'tokens', 'eject', 'migrate', '--version'], command).toContain(verb);
      if (verb === 'add') expect(() => parseAdd(args), command).not.toThrow();
      if (verb === 'list') expect(run([verb, ...args], { log() {}, warn() {} }), command).toBe(0);
    }
  });
});
