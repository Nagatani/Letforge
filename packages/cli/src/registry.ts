/** コピーの原本を読む。リポジトリの中ではサブモジュールを、配布版では同梱した複製を参照する。 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { iconCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { COMPONENTS } from '../../kit/src/core/components.ts';
import { SOUND_EVENTS } from '../../kit/src/core/events.ts';
import { ICON_ROLES } from '../../kit/src/core/icons.ts';
import { CATEGORIES, SOUNDS } from '../../plucklet/src/sound-engine/catalog.ts';
import { COMPONENT_NAMES, elementName, FORMATS, pascal, type Format } from './names.ts';
import type { Sources } from './plan.ts';

/** 原本として使うフォルダ。`packages/` からの相対パス。 */
export const SOURCE_DIRS = [
  'glyphlet/src/lib',
  'kit/src',
  'plucklet/src/sound-engine',
  'trellislet/src/components',
  'trellislet/src/react-layer',
  'trellislet/src/theme',
  'trellislet/src/web-components',
];

const packaged = import.meta.filename.endsWith('.js');
const ROOT = join(import.meta.dirname, packaged ? '../../../registry' : '../..');

/** 原本のパス → 内容。 */
export function readSources(root = ROOT): Sources {
  const sources = new Map<string, string>();
  for (const dir of SOURCE_DIRS) {
    let names: string[];
    try {
      names = readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' });
    } catch {
      throw new Error(
        `${dir} がありません。サブモジュールを取得してください: git submodule update --init`,
      );
    }
    for (const name of names) {
      if (!/\.(css|tsx?)$/.test(name)) continue;
      const path = `${dir}/${name.replaceAll('\\', '/')}`;
      sources.set(path, readFileSync(join(root, path), 'utf8'));
    }
  }
  return sources;
}

/** 部品の入口になる原本のパス。 */
export function componentPath(name: (typeof COMPONENT_NAMES)[number], format: Format): string {
  if (format === 'wc') return `trellislet/src/web-components/${elementName(name)}.ts`;
  return `trellislet/src/${format === 'react-layer' ? 'react-layer' : 'components'}/${pascal(name)}.tsx`;
}

export interface Catalog {
  components: Array<{ name: string; label: string; formats: Format[]; sounds: string[]; icons: string[] }>;
  icons: Array<{ name: string; label: string; category: string }>;
  sounds: Array<{ name: string; label: string; category: string }>;
}

/** 一覧表示とコマンドビルダーに使う、部品・アイコン・効果音の目録。 */
export function describe(sources: Sources): Catalog {
  return {
    components: COMPONENT_NAMES.map((name) => {
      const { label, events, roles, related } = COMPONENTS[name];
      return {
        name,
        label,
        formats: FORMATS.filter((format) => sources.has(componentPath(name, format))),
        sounds: [...new Set(events.map((event) => SOUND_EVENTS[event]))],
        icons: [...new Set([...roles.map((role) => ICON_ROLES[role]), ...related])],
      };
    }),
    icons: iconCatalog.map(({ name, label, category }) => ({ name, label, category })),
    sounds: Object.entries(SOUNDS).map(([name, { label, category }]) => ({
      name,
      label,
      category: CATEGORIES.find(({ id }) => id === category)?.label ?? category,
    })),
  };
}
