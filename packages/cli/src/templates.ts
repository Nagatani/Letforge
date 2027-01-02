/** 画面のひな形。部品とは違い、置いた後は利用者のファイルになるので、letforge.json には記録しない。 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { ComponentName } from '../../kit/src/core/components.ts';
import { TEMPLATES } from '../../trellislet/src/templates/catalog.ts';
import { componentName } from './names.ts';
import type { Sources } from './plan.ts';

const ROOT = 'trellislet/src/templates';
const LIBRARY = /import \{([^}]*)\} from '\.\.\/components';/;

const sourceOf = (sources: Sources, name: string): string => {
  const source = sources.get(`${ROOT}/${name}`);
  if (source === undefined) throw new Error(`原本がありません: ${ROOT}/${name}`);
  return source;
};

/** ひな形が使う部品。`useToast` と `ToastProvider` は Toast に、型は対象外にする。 */
export function templateComponents(sources: Sources, file: string): ComponentName[] {
  const names = LIBRARY.exec(sourceOf(sources, `${file}.tsx`))?.[1]?.split(',').map((name) => name.trim()).filter((name) => name && !name.startsWith('type ')) ?? [];
  return [
    ...new Set(
      names.map((name) => {
        const component = componentName(name === 'useToast' ? 'Toast' : name);
        if (!component) throw new Error(`${file} が使う ${name} は、部品の目録にありません`);
        return component;
      }),
    ),
  ].sort();
}

/** 置き場所。書き出し先の隣にする。例: `src/letforge` → `src/screens` */
export const templatesDir = (dir: string) => join(dirname(dir), 'screens').replaceAll('\\', '/');

export interface TemplateResult {
  created: string[];
  updated: string[];
  /** 既にあるため、書き換えなかった画面。 */
  kept: string[];
}

/** ひな形を書き出す。共通のファイルは、手を入れてあるかもしれないので、`force` でも上書きしない。 */
export function writeTemplates(cwd: string, dir: string, names: readonly string[], sources: Sources, { force = false, dryRun = false, useClient = false, library = `../${basename(dir)}` } = {}): TemplateResult {
  const result: TemplateResult = { created: [], updated: [], kept: [] };
  if (names.length === 0) return result;
  const target = templatesDir(dir);
  const screens = TEMPLATES.filter(({ name }) => names.includes(name)).map(({ file }) => `${file}.tsx`);
  for (const name of [...screens, 'useLoad.ts', 'screens.css']) {
    const path = join(cwd, target, name);
    const code = (!useClient || name.endsWith('.css') ? '' : "'use client';\n\n") + sourceOf(sources, name).replace("from '../components'", `from '${library}'`);
    if (existsSync(path)) {
      if (!screens.includes(name) || readFileSync(path, 'utf8').replaceAll('\r\n', '\n') === code) continue;
      if (!force) {
        result.kept.push(`${target}/${name}`);
        continue;
      }
      result.updated.push(`${target}/${name}`);
    } else {
      result.created.push(`${target}/${name}`);
    }
    if (dryRun) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, code);
  }
  return result;
}
