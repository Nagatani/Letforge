/** コピーの原本を読む。リポジトリの中ではサブモジュールを、配布版では同梱した複製を参照する。 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { animationCatalog, iconCatalog, motionCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { COMPONENTS } from '../../kit/src/core/components.ts';
import { SOUND_EVENTS } from '../../kit/src/core/events.ts';
import { ICON_ROLES } from '../../kit/src/core/icons.ts';
import { CATEGORIES, SOUNDS } from '../../plucklet/src/sound-engine/catalog.ts';
import { RULES } from '../../trellislet/src/guidelines/rules.ts';
import { maturityOf, type Maturity } from '../../trellislet/src/guidelines/status.ts';
import { TEMPLATES } from '../../trellislet/src/templates/catalog.ts';
import { COMPONENT_NAMES, elementName, FORMATS, pascal, type Format } from './names.ts';
import type { Sources } from './plan.ts';
import { templateComponents } from './templates.ts';

/** 原本として使うフォルダ。`packages/` からの相対パス。 */
export const SOURCE_DIRS = [
  'glyphlet/src/lib',
  'kit/src',
  'plucklet/src/sound-engine',
  'trellislet/src/components',
  'trellislet/src/guidelines',
  'trellislet/src/react-layer',
  'trellislet/src/templates',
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

export interface WcSpec {
  tag: string;
  className: string;
  props: string[];
  events: string[];
  slots: string[];
  cssVars: string[];
}

export interface Catalog {
  components: Array<{
    name: string;
    label: string;
    /** 成熟度。 */
    status: Maturity;
    formats: Format[];
    sounds: string[];
    icons: string[];
    wc?: WcSpec;
  }>;
  icons: Array<{ name: string; label: string; category: string }>;
  sounds: Array<{ name: string; label: string; category: string }>;
  animations: Array<{ name: string; label: string }>;
  motions: Array<{ name: string; label: string }>;
  templates: Array<{ name: string; label: string; summary: string; components: string[] }>;
  rules: Array<{ name: string; label: string; level: 'error' | 'warn'; url: string }>;
}

function extractWcSpec(tag: string, source: string): WcSpec {
  const expectedClass = pascal(tag);
  const classMatch =
    source.match(new RegExp(`export class (${expectedClass})\\b`)) ??
    source.match(/export class (Tl\w+)\b/);
  const className = classMatch?.[1] ?? expectedClass;

  // 該当クラスの本体以降を対象にする（複数クラス定義があるファイル対応）
  const classBody = classMatch?.index !== undefined ? source.slice(classMatch.index) : source;
  const propsBlock = classBody.match(/static override props = \{([\s\S]*?)\};/)?.[1] ?? '';
  // 1 行に複数並べた書き方もある。文字列の中の「,」や「:」を拾わないよう、先に中身を消す
  const props = [...propsBlock.replace(/'(?:[^'\\]|\\.)*'/g, "''").matchAll(/(?:^|,)\s*(\w+)\s*:/g)].map((match) => match[1]!);

  // this.emit('tl-xxx', { ... }) と JSDoc の イベント： 行からイベントを収集
  const emitMap = new Map<string, string>();
  for (const match of classBody.matchAll(/this\.emit\('([^']+)'(?:,\s*(\{[^}]*\}|[^,)]+))?/g)) {
    const event = match[1]!;
    const detail = match[2]?.trim();
    if (!emitMap.has(event)) emitMap.set(event, detail && detail !== '{}' ? detail : '');
  }
  const eventNote = source.match(/イベント：([^\n*]+)/)?.[1] ?? '';
  for (const match of eventNote.matchAll(/`(tl-[\w-]+)`/g)) {
    const event = match[1]!;
    if (!emitMap.has(event)) emitMap.set(event, '');
  }
  const events = [...emitMap.entries()].map(([name, detail]) => (detail ? `${name} ${detail}` : name));

  const slots = [
    ...new Set([...classBody.matchAll(/<slot(?:\s+name="([^"]+)")?/g)].map((match) => match[1] ?? 'default')),
  ].sort((a, b) => (a === 'default' ? -1 : b === 'default' ? 1 : a.localeCompare(b)));

  const stylesBlock = source.match(/const styles = \/\* css \*\/ `([\s\S]*?)`;/)?.[1] ?? '';
  const cssVars = [...new Set([...stylesBlock.matchAll(/var\((--tl-[\w-]+)/g)].map((match) => match[1]!))].sort();

  return { tag, className, props, events, slots, cssVars };
}

/** 一覧表示とコマンドビルダーに使う、部品・アイコン・効果音の目録。 */
export function describe(sources: Sources): Catalog {
  return {
    components: COMPONENT_NAMES.map((name) => {
      const { label, events, roles, related } = COMPONENTS[name];
      const wcPath = componentPath(name, 'wc');
      const wcSource = sources.get(wcPath);
      return {
        name,
        label,
        status: maturityOf(pascal(name)),
        formats: FORMATS.filter((format) => sources.has(componentPath(name, format))),
        sounds: [...new Set(events.map((event) => SOUND_EVENTS[event]))],
        icons: [...new Set([...roles.map((role) => ICON_ROLES[role]), ...related])],
        ...(wcSource ? { wc: extractWcSpec(elementName(name), wcSource) } : {}),
      };
    }),
    icons: iconCatalog.map(({ name, label, category }) => ({ name, label, category })),
    sounds: Object.entries(SOUNDS).map(([name, { label, category }]) => ({
      name,
      label,
      category: CATEGORIES.find(({ id }) => id === category)?.label ?? category,
    })),
    animations: animationCatalog.map(({ name, label }) => ({ name, label })),
    motions: motionCatalog.map(({ name, label }) => ({ name, label })),
    templates: TEMPLATES.map(({ name, file, label, summary }) => ({ name, label, summary, components: templateComponents(sources, file) })),
    rules: Object.entries(RULES).map(([name, { title, level, ref }]) => ({ name, label: title, level, url: ref.url })),
  };
}
