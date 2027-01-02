/** 導入したい内容から、書き出すファイルの一覧を求める純粋関数。 */
import { editorFiles, type Framework } from './editor.ts';
import { brandCss, brandSettings, decodeBrand, type Brand } from './brand.ts';
import { COMPONENTS, type ComponentName } from '../../kit/src/core/components.ts';
import { ICON_ROLES } from '../../kit/src/core/icons.ts';
import { PRESETS, type PresetName } from '../../kit/src/core/presets.ts';
import { elementName, pascal, type Format } from './names.ts';

export type Sources = ReadonlyMap<string, string>;

/** プロジェクトに導入済みの内容。letforge.json に保存する。 */
export interface Install {
  format: Format;
  preset: PresetName;
  /** 自分で作ったテーマのコード。元のテーマは `preset` と同じ。 */
  theme?: string;
  /** 部品名 → 音やアイコンを配線したものを使うか。 */
  components: Partial<Record<ComponentName, { wired: boolean }>>;
  sound: boolean;
  icons: string[];
  /** CSS アニメーション付きの絵。 */
  animations: string[];
  /** 要素を動かすプリセットを含めるか。 */
  motion: boolean;
  /** 画面の校正パネルを含めるか。 */
  inspector: boolean;
  /** 部品の内側のアイコン（矢印や × など）も、描き方に合わせて切り替えるか。 */
  iconSets: boolean;
  /** 指定プリセットの色と形・アイコンセット・効果音テーマだけを含めるか。 */
  singlePreset?: boolean;
  /** 選んだテーマを保存する名前。Web Components 版の入口に書き込む。 */
  storageKey?: string;
  /** `'use client'` を付けるか。Next.js などのサーバーコンポーネントから読み込むときに要る。 */
  useClient?: boolean;
  /** Web Components 版で、要素の型を置くフレームワーク。 */
  frameworks?: Framework[];
}

export interface AddRequest {
  components: readonly ComponentName[];
  sound: boolean;
  icons: boolean;
  extraIcons: readonly string[];
  animations: readonly string[];
  motion: boolean;
  inspector: boolean;
}

/** 導入済みの内容に、追加の依頼を重ねる。すでに配線した部品や音は外さない。 */
export function merge(install: Install, { components, sound, icons, extraIcons, animations, motion, inspector }: AddRequest): Install {
  const next = { ...install.components };
  const names = new Set([...install.icons, ...extraIcons]);
  for (const name of components) {
    const { events, roles, related } = COMPONENTS[name];
    const wired = (sound && events.length > 0) || (icons && roles.length > 0);
    next[name] = { wired: wired || (next[name]?.wired ?? false) };
    if (icons) for (const icon of [...roles.map((role) => ICON_ROLES[role]), ...related]) names.add(icon);
  }
  return {
    ...install,
    components: next,
    sound: install.sound || sound,
    icons: [...names].sort(),
    animations: [...new Set([...install.animations, ...animations])].sort(),
    motion: install.motion || motion,
    inspector: install.inspector || inspector,
    iconSets: install.iconSets || icons || names.size > 0,
  };
}

const IMPORT = /(\bfrom\s+|\bimport\s+)'([^']+)'/g;
/** 原本側の生成手順の案内。コピー先では意味を持たないので取り除く。 */
const SOURCE_NOTE = /^(?:\/\/|\/\*).*`npm run \w+`.*\n+/gm;

const CX = { modules: 'trellislet/src/components/lib/cx.ts', layer: 'trellislet/src/react-layer/lib/cx.ts' };

const TARGETS: Array<[prefix: string, target: string]> = [
  ['trellislet/src/', ''],
  ['plucklet/src/sound-engine/', 'sound-engine/'],
  ['glyphlet/src/lib/react/', 'icons/'],
  ['glyphlet/src/lib/svg/', 'icons/'],
  ['glyphlet/src/lib/motion/', 'motion/'],
  ['kit/src/', 'kit/'],
];

function targetOf(id: string): string {
  for (const [prefix, target] of TARGETS) if (id.startsWith(prefix)) return target + id.slice(prefix.length);
  throw new Error(`書き出し先が決まっていません: ${id}`);
}

function resolvePath(from: string, specifier: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const part of specifier.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

function relativePath(from: string, to: string): string {
  const a = from.split('/').slice(0, -1);
  const b = to.split('/');
  while (a.length > 0 && a[0] === b[0]) {
    a.shift();
    b.shift();
  }
  return `${a.length > 0 ? '../'.repeat(a.length) : './'}${b.join('/')}`;
}

/** パッケージ名での import が指す原本。React などの外部パッケージなら `undefined`。 */
function packageEntry(specifier: string, format: Format): string | undefined {
  if (specifier === 'plucklet') return 'plucklet/src/sound-engine/index.ts';
  if (specifier === 'glyphlet/react/switchable') return 'glyphlet/src/lib/react/switchable.tsx';
  if (specifier === 'glyphlet/motion') return 'glyphlet/src/lib/motion/index.ts';
  if (specifier === 'glyphlet/motion/react') return 'glyphlet/src/lib/motion/react.tsx';
  if (specifier === 'glyphlet/svg') return 'glyphlet/src/lib/svg/index.ts';
  if (specifier === 'glyphlet/svg/sets') return 'glyphlet/src/lib/svg/sets/index.ts';
  const element = specifier.match(/^trellislet\/web-components\/([\w/-]+)$/)?.[1];
  if (element) return `trellislet/src/web-components/${element}.ts`;
  const component = specifier.match(/^trellislet\/react\/([\w/-]+)$/)?.[1];
  if (component) return `trellislet/src/${format === 'react-layer' ? 'react-layer' : 'components'}/${component}.tsx`;
  return undefined;
}

/** アイコンの描き方ごとの原本。線画と Duotone は icons.* に含まれる。 */
const ICON_SETS = ['modern', 'organic', 'retro', 'cyberpunk', 'wa', 'showa'] as const;
type IconSetName = (typeof ICON_SETS)[number];

const isIconSet = (variant: string): variant is IconSetName => (ICON_SETS as readonly string[]).includes(variant);

function pick(source: string, block: RegExp, names: readonly string[], nameOf: (raw: string) => string): string[] {
  const blocks = new Map([...source.matchAll(block)].map((match) => [match[1]!, match[0].trimEnd()]));
  return names.map((name) => {
    const found = blocks.get(nameOf(name));
    if (!found) throw new Error(`原本に ${name} が見つかりません`);
    return found;
  });
}

/**
 * tokens.css から、ほかのテーマの色と形を除く。残すテーマは `:root` にも当てるので、`data-theme` を書かなくても効く。
 * 出入りの動き（`data-motion`）はテーマと別に選べるので、すべて残す。
 */
function singlePresetTokens(source: string, theme: string): string {
  let kept = 0;
  const result = source.replace(
    /(?:\/\* -+ [^\n]* -+ \*\/\n)? *:where\(([^{}]*)\) \{\n[^{}]*\}\n\n?/g,
    (block, selector: string) => {
      if (selector.includes('data-motion')) return block;
      if (selector.includes('data-contrast')) {
        // 明るい表示の側にも、除く条件として暗い表示の指定が入っている
        const [, setting, , mode] = /^\[data-contrast='(\w+)'\](\[data-theme='\w+'\])?(\[data-mode='dark'\])?/.exec(selector)!;
        if (!selector.includes(`[data-theme='${theme}']`)) return '';
        return block.replace(selector, () => `[data-contrast='${setting}']${mode ?? ":not([data-mode='dark'])"}`);
      }
      const dark = selector.includes("[data-mode='dark']");
      const owner = /\[data-theme='(\w+)'\]/.exec(selector)?.[1] ?? (dark ? 'minimal' : undefined);
      if (!owner) return block;
      if (owner !== theme) return '';
      kept += 1;
      if (theme === 'minimal') return block;
      return block.replace(selector, () => (dark ? "[data-mode='dark']" : `:root, [data-theme='${theme}'], [data-mode='light']`));
    },
  );
  // 原本の書き方が変わったら、欠けたまま書き出さずに止める
  if (kept !== (theme === 'minimal' ? 3 : 2)) throw new Error(`原本の tokens.css から ${theme} の定義を取り出せません`);
  return `/* --single-preset により ${theme} の色と形だけを含めている */\n${result}`;
}

function singlePresetSoundEngine(baseSource: string, soundTheme: string): string {
  return `${baseSource}sounds.setTheme('${soundTheme}');\n`;
}

function singlePresetSoundThemes(preset: PresetName, soundTheme: string): string {
  return `// --single-preset により ${preset} の効果音テーマのみを含めている
import type { SoundId, ThemeName } from '../catalog';
import type { Recipe } from '../types';
import { ${soundTheme} } from './${soundTheme}';

export const RECIPES: Readonly<Record<ThemeName, Readonly<Record<SoundId, Recipe>>>> = {
  ${soundTheme},
} as unknown as Readonly<Record<ThemeName, Readonly<Record<SoundId, Recipe>>>>;
`;
}

function singlePresetSvgSetsIndex(sources: Sources, variant: IconSetName | null): string {
  const source = sources.get('glyphlet/src/lib/svg/sets/index.ts')!;
  if (!variant) {
    return `import type { IconName } from '../icons';
import { renderIcon, type IconOptions, type IconVariant } from '../render';

export const iconSets = {} as const;
export type SetName = never;
export const SET_STROKE: Readonly<Record<string, number>> = {};
export const SET_SIZE: Readonly<Record<string, number>> = {};

export interface StyledIconOptions extends Omit<IconOptions, 'variant'> {
  /** 既定値 \`outline\` */
  variant?: IconVariant | string;
}

export function renderStyledIcon(name: IconName, options: StyledIconOptions = {}): string {
  const { variant = 'outline', ...rest } = options;
  return renderIcon(name, { ...rest, variant: variant === 'duotone' ? 'duotone' : 'outline' });
}
`;
  }
  const dropImports = ICON_SETS.filter((name) => name !== variant)
    .map((name) => `import { ${name}Icons } from './${name}';\n`)
    .reduce((code, line) => code.replace(line, ''), source);
  const narrowed = dropImports
    .replace(
      /export const iconSets = \{[\s\S]*?\} as const;/,
      `export const iconSets = {\n  ${variant}: ${variant}Icons,\n} as const;`,
    )
    .replace(/export const SET_STROKE: Readonly<Record<SetName, number>>/, 'export const SET_STROKE: Readonly<Record<string, number>>')
    .replace(/export const SET_SIZE: Readonly<Record<SetName, number>>/, 'export const SET_SIZE: Readonly<Record<string, number>>')
    .replace(/const attributes: Record<SetName,/, 'const attributes: Record<string,')
    .replace(/variant\?: IconVariant \| SetName;/, 'variant?: IconVariant | string;')
    .replace(
      /if \(variant === 'outline' \|\| variant === 'duotone'\) return renderIcon\(name, \{ \.\.\.rest, variant \}\);/,
      `if (variant === 'outline' || variant === 'duotone' || variant !== '${variant}') return renderIcon(name, { ...rest, variant: variant === 'duotone' ? 'duotone' : 'outline' });`,
    )
    .replace(/const body = iconSets\[variant\]\[name\]/, `const body = iconSets[variant][name]`)
    .replace(
      /strokeWidth = SET_STROKE\[variant\]/,
      'strokeWidth = SET_STROKE[variant] ?? 0',
    )
    .replace(/attributes\[variant\]\(ink, strokeWidth\)/, 'attributes[variant]!(ink, strokeWidth)');
  return narrowed;
}

/** 読めることは、設定を読むときに確かめてある。 */
function readBrand(code: string): Brand {
  const brand = decodeBrand(code);
  if (typeof brand === 'string') throw new Error(brand);
  return brand;
}

/** 使うアイコンだけに絞った原本や、不要な機能の空の実装に差し替える。 */
function overrides(sources: Sources, { format, preset, theme, sound, icons, animations, iconSets, singlePreset }: Install): Map<string, string> {
  const read = (id: string) => sources.get(id)!;
  const result = new Map<string, string>();
  const brand = theme === undefined ? undefined : readBrand(theme);
  const { icon, sound: soundName } = brand ? brandSettings(brand) : {};
  const targetPreset = { ...PRESETS[preset], ...(icon && { icon }), ...(soundName && { sound: soundName }) };
  const keepSet = singlePreset ? (isIconSet(targetPreset.icon.variant) ? targetPreset.icon.variant : null) : undefined;
  const activeSets = singlePreset ? (keepSet ? [keepSet] : []) : [...ICON_SETS];

  if (singlePreset) {
    const id = 'trellislet/src/theme/tokens.css';
    result.set(id, singlePresetTokens(read(id), targetPreset.ui));
  }
  if (brand) {
    const id = 'trellislet/src/theme/tokens.css';
    result.set(id, `${(result.get(id) ?? read(id)).trimEnd()}\n\n${brandCss(read(id), brand, { single: singlePreset === true })}`);
  }

  if (!sound) {
    result.set('kit/src/core/engine.ts', read('kit/src/core/engine.none.ts'));
  } else if (singlePreset) {
    const soundTheme = targetPreset.sound;
    result.set('kit/src/core/engine.ts', singlePresetSoundEngine(read('kit/src/core/engine.ts'), soundTheme));
    result.set('plucklet/src/sound-engine/themes/index.ts', singlePresetSoundThemes(preset, soundTheme));
  }

  if (!iconSets) {
    for (const dir of ['react', 'elements']) result.set(`kit/src/${dir}/ui-icons.ts`, read(`kit/src/${dir}/ui-icons.none.ts`));
  } else if (singlePreset) {
    if (!keepSet) {
      for (const dir of ['react', 'elements']) result.set(`kit/src/${dir}/ui-icons.ts`, read(`kit/src/${dir}/ui-icons.none.ts`));
    } else {
      result.set(
        'kit/src/elements/ui-icons.ts',
        read('kit/src/elements/ui-icons.ts')
          .replace(/^import \{ (\w+)Icons \} from 'trellislet\/web-components\/icon-sets\/\1';\n/gm, (line, name: string) =>
            name === keepSet ? line : '',
          )
          .replace(
            /const SETS: Partial<Record<IconVariant, ElementIconSet>> = \{[\s\S]*?\};/,
            `const SETS: Partial<Record<IconVariant, ElementIconSet>> = {\n  ${keepSet}: ${keepSet}Icons,\n};`,
          ),
      );
      result.set(
        'kit/src/react/ui-icons.ts',
        read('kit/src/react/ui-icons.ts')
          .replace(/^import \{ (\w+)Icons \} from 'trellislet\/react\/icon-sets\/\1';\n/gm, (line, name: string) =>
            name === keepSet ? line : '',
          )
          .replace(
            /export const uiIcons: Partial<Record<IconVariant, IconSet>> = \{[\s\S]*?\};/,
            `export const uiIcons: Partial<Record<IconVariant, IconSet>> = {\n  ${keepSet}: ${keepSet}Icons,\n};`,
          ),
      );
    }
  }

  if (animations.length > 0) {
    if (format === 'wc') {
      const id = 'glyphlet/src/lib/svg/animations/data.ts';
      const blocks = pick(read(id), /^ {2}'([\w-]+)': \{\n[\s\S]*?\n {2}\},\n/gm, animations, String);
      result.set(
        id,
        `/** 各アニメーションの大きさ・CSS・図形。 */
export const animationParts = {
${blocks.join('\n')}
} as const;

export type AnimationName = keyof typeof animationParts;
`,
      );
    } else {
      const id = 'glyphlet/src/lib/react/animations.tsx';
      const blocks = pick(read(id), /^export const (\w+)Animation = \/\*#__PURE__\*\/ createAnimation\([\s\S]*?\n\);\n/gm, animations, pascal);
      result.set(id, `import { createAnimation } from './create-animation';\n\n${blocks.join('\n\n')}\n`);
    }
  }

  if (format === 'wc') {
    if (icons.length === 0) {
      result.set('kit/src/elements/draw-icon.ts', read('kit/src/elements/draw-icon.none.ts'));
      return result;
    }
    const blocks = pick(read('glyphlet/src/lib/svg/icons.ts'), /^ {2}'([\w-]+)': \{\n[\s\S]*?\n {2}\},\n/gm, icons, String);
    result.set(
      'glyphlet/src/lib/svg/icons.ts',
      `/** 各アイコンの中身。\`tone\` は Duotone の淡い塗り、\`line\` は線画。 */
export const iconParts = {
${blocks.join('\n')}
} as const;

export type IconName = keyof typeof iconParts;
`,
    );
    if (singlePreset) {
      result.set('glyphlet/src/lib/svg/sets/index.ts', singlePresetSvgSetsIndex(sources, keepSet ?? null));
    }
    for (const set of activeSets) {
      const id = `glyphlet/src/lib/svg/sets/${set}.ts`;
      const entries = pick(read(id), /^ {2}'([\w-]+)':\n {4}'.*',\n/gm, icons, String);
      result.set(id, `export const ${set}Icons = {\n${entries.join('\n')}\n} as const;\n`);
    }
    result.set(
      'glyphlet/src/lib/svg/illustrations.ts',
      `/** イラストは含めていない。必要なら Glyphlet の src/lib/svg/illustrations.ts で置き換える。 */
export const illustrationParts = {} as const;

export type IllustrationName = keyof typeof illustrationParts;
`,
    );
    return result;
  }

  const roles = Object.entries(ICON_ROLES).filter(([, icon]) => icons.includes(icon));
  const imports = [...new Set(roles.map(([, icon]) => `${pascal(icon)}Icon`))].sort();
  result.set(
    'kit/src/react/icon-set.ts',
    roles.length === 0
      ? read('kit/src/react/icon-set.none.ts')
      : `/** 部品に自動で入るアイコン。 */
import { ${imports.join(', ')} } from 'glyphlet/react/switchable';
import type { IconSet } from './Icon';

export const iconSet: IconSet = {
${roles.map(([role, icon]) => `  ${role}: ${pascal(icon)}Icon,`).join('\n')}
};
`,
  );
  const blocks = pick(
    read('glyphlet/src/lib/react/icons.tsx'),
    /^export const (\w+)Icon = \/\*#__PURE__\*\/ createIcon\([\s\S]*?\n\);\n/gm,
    icons,
    pascal,
  );
  result.set('glyphlet/src/lib/react/icons.tsx', `import { createIcon } from './create';\n\n${blocks.join('\n\n')}\n`);
  for (const set of activeSets) {
    const id = `glyphlet/src/lib/react/sets/${set}.tsx`;
    const entries = pick(read(id), /^export const (\w+)Icon = \/\*#__PURE__\*\/ createSetIcon\([\s\S]*?\n\);\n/gm, icons, pascal);
    result.set(id, `import { createSetIcon } from './create';\n\n${entries.join('\n\n')}\n`);
  }
  const switchable = read('glyphlet/src/lib/react/switchable.tsx');
  if (singlePreset) {
    result.set(
      'glyphlet/src/lib/react/sets/create.tsx',
      read('glyphlet/src/lib/react/sets/create.tsx')
        .replace(
          'Record<SetName, Glyph<SetIconProps>>',
          'Partial<Record<SetName, Glyph<SetIconProps>>>',
        )
        .replace(
          '    const Styled = sets[variant];\n    return <Styled ref={ref} {...props} />;',
          '    const Styled = sets[variant];\n    return Styled ? <Styled ref={ref} {...props} /> : <Base ref={ref} variant="outline" {...props} />;',
        ),
    );
    const setImports = keepSet ? `import * as ${keepSet} from './sets/${keepSet}';\n` : '';
    const entries = icons.map((icon) => {
      const name = `${pascal(icon)}Icon`;
      const variantLine = keepSet ? `\n  ${keepSet}: ${keepSet}.${name},` : '';
      return `export const ${name} = /*#__PURE__*/ createSwitchableIcon('${name}', {\n  base: base.${name},${variantLine}\n});`;
    });
    result.set(
      'glyphlet/src/lib/react/switchable.tsx',
      `import * as base from './icons';\n${setImports}import { createSwitchableIcon } from './sets/create';\n\n${entries.join('\n\n')}\n`,
    );
  } else {
    const entries = pick(switchable, /^export const (\w+)Icon = \/\*#__PURE__\*\/ createSwitchableIcon\([\s\S]*?\n\}\);\n/gm, icons, pascal);
    result.set(
      'glyphlet/src/lib/react/switchable.tsx',
      `${[...switchable.matchAll(/^import .*\n/gm)].join('')}\n${entries.join('\n\n')}\n`,
    );
  }
  return result;
}

export const INDEX_NOTE = '// 導入済みの部品の入口。`letforge add` のたびに作り直されるので、直接編集しない。\n';

/** 設定を、TypeScript の書き方にする。 */
export const literal = (value: object): string =>
  `{ ${Object.entries(value).map(([name, item]) => `${name}: ${typeof item === 'object' ? literal(item as object) : `'${item}'`}`).join(', ')} }`;

function indexSource({ format, preset, theme, components, sound, icons, animations, motion, storageKey }: Install): string {
  const motionExport = motion ? "export * from './motion/index';\n" : '';
  const names = Object.keys(components).sort() as ComponentName[];
  const settings = theme === undefined ? undefined : literal(brandSettings(readBrand(theme)));
  if (format === 'wc') {
    const elements = [...new Set(names.map(elementName))].map((name) => `import './web-components/${name}';\n`);
    return `${INDEX_NOTE}${motion && sound ? "import { createSoundMotion } from './kit/core/motion-sound';\n" : ''}import { startLetforge } from './kit/elements/index';
${elements.join('')}
export * from './kit/elements/index';
${animations.length > 0 ? "export * from './icons/animations/index';\n" : ''}${motionExport}
/** 読み込むと、ページ全体の tl-* 要素にテーマ・音・アイコンの連動が付く。 */
export const letforge = startLetforge({ initial: ${settings ?? `{ preset: '${preset}' }`}${storageKey ? `, storageKey: '${storageKey}'` : ''} });
${
      motion && sound ? `
/** 動きと、拍の合う音を同時に出す。 */\nexport const animateWithSound = createSoundMotion(letforge);\n` : ''
    }`;
  }
  const dir = format === 'react-layer' ? 'react-layer' : 'components';
  return `${INDEX_NOTE}export { PRESET_NAMES, PRESETS } from './kit/core/presets';
export { useLetforge, useSound } from './kit/react/context';
export { Icon, IconLabel } from './kit/react/Icon';
export { LetforgeProvider } from './kit/react/LetforgeProvider';
${settings ? `\n/** 自分のテーマ（${theme}）の最初の設定。LetforgeProvider の initial に渡す。 */\nexport const themeSettings = ${settings} as const;\n\n` : ''}${icons.length > 0 ? "export * from './icons/switchable';\n" : ''}${animations.length > 0 ? "export * from './icons/animations';\n" : ''}${
    motion ? `${motionExport}export * from './${sound ? 'kit/react/Motion' : 'motion/react'}';\n` : ''
  }${names
    .map((name) => `export * from './${components[name]!.wired ? 'kit/react' : dir}/${pascal(name)}';\n`)
    .join('')}`;
}

/**
 * サーバーコンポーネントから直接読み込めるように、React の部品とフックに付ける。使わない環境では、ビルドの警告になることがある。
 * index.ts には付けない（`export *` のあるファイルには使えないため）。
 */
export const clientDirective = (target: string, code: string) =>
  target.endsWith('.tsx') || /^import (?!type\b)[^;]*? from 'react';/m.test(code) ? "'use client';\n\n" : '';

/** 書き出すファイル。導入先フォルダからの相対パス → 内容。 */
export function plan(sources: Sources, install: Install): Map<string, string> {
  const { format, components, sound, icons, animations, motion, inspector } = install;
  const replaced = overrides(sources, install);
  const read = (id: string) => replaced.get(id) ?? sources.get(id);

  const entries = ['trellislet/src/theme/tokens.css', 'trellislet/src/theme/base.css'];
  if (format === 'wc') {
    entries.push('kit/src/elements/index.ts', 'trellislet/src/web-components/tl-base.ts');
  } else {
    entries.push('kit/src/react/LetforgeProvider.tsx', 'kit/src/react/Icon.tsx');
    entries.push(format === 'react-layer' ? CX.layer : CX.modules);
    if (icons.length > 0) entries.push('glyphlet/src/lib/react/switchable.tsx');
  }
  if (animations.length > 0) {
    entries.push(format === 'wc' ? 'glyphlet/src/lib/svg/animations/index.ts' : 'glyphlet/src/lib/react/animations.tsx');
  }
  // 公開する画面に混ざらないよう、index.ts からは読み込まない
  if (inspector) entries.push('trellislet/src/guidelines/inspector.ts');
  if (motion) {
    entries.push('glyphlet/src/lib/motion/index.ts');
    if (sound) entries.push('kit/src/core/motion-sound.ts');
    if (format !== 'wc') entries.push(sound ? 'kit/src/react/Motion.tsx' : 'glyphlet/src/lib/motion/react.tsx');
  }
  for (const [name, { wired }] of Object.entries(components) as Array<[ComponentName, { wired: boolean }]>) {
    entries.push(
      format === 'wc'
        ? `trellislet/src/web-components/${elementName(name)}.ts`
        : wired
          ? `kit/src/react/${pascal(name)}.tsx`
          : packageEntry(`trellislet/react/${pascal(name)}`, format)!,
    );
  }

  const files = new Map<string, string>();
  const queue = new Set(entries);
  for (const id of queue) {
    const source = read(id);
    if (source === undefined) throw new Error(`原本がありません: ${id}`);
    const target = targetOf(id);
    const code = source.replace(IMPORT, (whole, keyword: string, specifier: string) => {
      const external = !specifier.startsWith('.');
      const base = external ? packageEntry(specifier, format) : resolvePath(id, specifier);
      if (!base) return whole;
      const found = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((candidate) => read(candidate) !== undefined);
      if (!found) throw new Error(`${id} が参照する ${specifier} がありません`);
      queue.add(found);
      if (external) return `${keyword}'${relativePath(target, targetOf(found)).replace(/\.tsx?$/, '')}'`;
      // 拡張子付きの import は、導入先の設定によっては型検査で誤りになる
      return whole.replace(/\.tsx?'$/, "'");
    });
    files.set(target, (install.useClient && format !== 'wc' ? clientDirective(target, code) : '') + code.replace(SOURCE_NOTE, ''));
  }
  files.set('index.ts', indexSource(install));
  const elements = [...new Set((Object.keys(components) as ComponentName[]).sort().map(elementName))].map((name) => `web-components/${name}`);
  if (format === 'wc' && elements.length > 0) {
    for (const [name, text] of editorFiles(elements, (path) => files.get(`${path}.ts`)!, install.frameworks ?? [])) files.set(name, text);
  }
  return files;
}
