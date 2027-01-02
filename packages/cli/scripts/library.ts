/**
 * npm パッケージの、import して使う部分（dist/）を作る。
 *
 * 中身は `letforge add --all` が書き出すものと同じ（`plan()` の結果）なので、コピーして使う版と食い違わない。
 * 違いは 3 つ：型と JavaScript に変換する、CSS を 1 つにまとめる、効果音を別の入口（letforge/sound）に分ける。
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { animationCatalog, iconCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { COMPONENTS, type ComponentName } from '../../kit/src/core/components.ts';
import { editorFiles, FRAMEWORKS } from '../src/editor.ts';
import { COMPONENT_NAMES, elementName, type Format } from '../src/names.ts';
import { plan, type Install, type Sources } from '../src/plan.ts';
import { readSources } from '../src/registry.ts';

const ICON_SETS = ['modern', 'organic', 'retro', 'cyberpunk', 'wa', 'showa'];

const everything = (format: Format): Install => ({
  format,
  preset: 'minimal',
  components: Object.fromEntries(
    COMPONENT_NAMES.map((name) => [name, { wired: COMPONENTS[name].events.length + COMPONENTS[name].roles.length > 0 }]),
  ) as Partial<Record<ComponentName, { wired: boolean }>>,
  sound: true,
  icons: iconCatalog.map(({ name }) => name).sort(),
  animations: animationCatalog.map(({ name }) => name).sort(),
  motion: true,
  inspector: true,
  iconSets: true,
  useClient: true,
});

/** 効果音は約 160 kB あるので、`letforge/sound` を読み込んだ人だけに届ける。名前と型は、音がなくても使える。 */
const ENGINE = `import { THEMES, type SoundId, type ThemeName } from '../../sound-engine/catalog';

export type { SoundId };
export type SoundTheme = ThemeName;

export interface SoundPort {
  play(sound: SoundId): boolean;
  setTheme(theme: SoundTheme): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
}

export const SOUND_THEMES: readonly SoundTheme[] = THEMES;
/** \`letforge/sound\` の \`sounds\` を、\`LetforgeProvider\` か \`startLetforge()\` の \`engine\` に渡すと鳴る。 */
export const engine: SoundPort | null = null;
`;

/**
 * 298 種のアイコンを描き方の数だけ持つと約 1 MB になるので、線画以外は、選ばれたときに読み込む。
 * 読み込みが終わるまでは線画で描き、終わったら `<lf-icon>` に描き直させる。
 */
const DRAW_ICON = `import { iconParts, type IconName } from '../../svg/icons';
import { renderIcon } from '../../svg/render';
import { renderSetIcon, type SetName } from '../../svg/sets/index';
import type { IconStyle } from '../core/presets';

const LOADERS: Record<SetName, () => Promise<Readonly<Record<string, string>>>> = {
${ICON_SETS.map((set) => `  ${set}: () => import('../../svg/sets/${set}.js').then(({ ${set}Icons }) => ${set}Icons),`).join('\n')}
};
const loaded = new Map<SetName, Readonly<Record<string, string>>>();
const loading = new Set<SetName>();
const listeners = new Set<() => void>();

function load(set: SetName) {
  if (loading.has(set)) return;
  loading.add(set);
  LOADERS[set]().then(
    (icons) => {
      loaded.set(set, icons);
      for (const listener of listeners) listener();
    },
    // 通信の失敗など。次に描くときに、もう一度試す
    () => loading.delete(set),
  );
}

/** 名前のアイコンを SVG 文字列にする。登録されていない名前なら \`null\`。 */
export function drawIcon(name: string, { variant, ...style }: IconStyle & { title?: string | undefined }): string | null {
  if (!Object.hasOwn(iconParts, name)) return null;
  if (variant === 'outline' || variant === 'duotone') return renderIcon(name as IconName, { ...style, variant });
  const body = loaded.get(variant)?.[name];
  if (body !== undefined) return renderSetIcon(variant, body, style);
  load(variant);
  return renderIcon(name as IconName, style);
}

/** あとからアイコンが使えるようになったときの知らせを受け取る。 */
export function watchIcons(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
`;

/** 描き方ごとのアイコンの束を外し、渡された図形を描く形にする。原本の書き方が変わったら、例外で止める。 */
function lazyIconSets(source: string): string {
  const edits: Array<[pattern: RegExp, text: string]> = [
    [/(?:import \{ \w+Icons \} from '[^']+';\n){6}/, ''],
    [/export const iconSets = \{[\s\S]*?\} as const;/, ''],
    [/export type SetName = keyof typeof iconSets;/, `export type SetName = ${ICON_SETS.map((set) => `'${set}'`).join(' | ')};`],
    [/import type \{ IconName \} from '[^']+';\n/, ''],
    [/import \{ renderIcon, type IconOptions, type IconVariant \}/, 'import type { IconOptions }'],
    [/ {2}\/\*\* 既定値 `outline` \*\/\n {2}variant\?: IconVariant \| SetName;\n/, ''],
    [
      /export function renderStyledIcon\([\s\S]*?strokeWidth = SET_STROKE\[variant\], color = 'currentColor', title \} = rest;/,
      "export function renderSetIcon(variant: SetName, source: string, { size = SET_SIZE[variant], strokeWidth = SET_STROKE[variant], color = 'currentColor', title }: StyledIconOptions = {}): string {",
    ],
    [/iconSets\[variant\]\[name\]/, 'source'],
  ];
  return edits.reduce((code, [pattern, text]) => {
    if (!pattern.test(code)) throw new Error(`原本の svg/sets/index.ts の書き方が変わっています: ${pattern}`);
    return code.replace(pattern, () => text);
  }, source);
}

/** 公開する入口。ここにある名前が、互換性を守る範囲になる。 */
const ENTRIES: Record<string, string> = {
  'sound.ts': "export * from './sound-engine/index';\n",
  'icons.ts': "export * from './icons/switchable';\n",
  'animations.ts': "export * from './icons/animations';\n",
  'motion.ts': "export * from './motion/index';\n",
  'inspector.ts': "export * from './guidelines/inspector';\n",
};

const IMPORT = /(\bfrom\s+|\bimport\s+)'(\.[^']+)'/g;

/** 書き出すファイルを、1 つのフォルダにまとめる。React と Web Components で同じ名前になるアイコンは、`svg/` に分ける。 */
function collectModules(sources: Sources): Map<string, string> {
  const files = new Map<string, string>();
  const add = (path: string, code: string) => {
    if (files.has(path) && files.get(path) !== code) throw new Error(`同じ場所に、違う内容を書き出そうとしています: ${path}`);
    files.set(path, code);
  };
  const react = plan(sources, everything('react-layer'));
  for (const [path, code] of react) add(path === 'index.ts' ? 'react.ts' : path, code);

  const elements = plan(sources, everything('wc'));
  const move = (path: string) => path.replace(/^icons\//, 'svg/');
  for (const [path, code] of elements) {
    // 補完データと型は、buildLibrary がパッケージ用に作る
    if (path === 'index.ts' || path.startsWith('editor/')) continue;
    const target = move(path);
    add(
      target,
      code.replace(IMPORT, (_, keyword: string, specifier: string) => {
        const to = posix.relative(posix.dirname(target), move(posix.join(posix.dirname(path), specifier)));
        return `${keyword}'${to.startsWith('.') ? to : `./${to}`}'`;
      }),
    );
  }
  const tags = [...files.keys()].filter((path) => /^web-components\/tl-(?!base)[\w-]+\.ts$/.test(path)).sort();
  add('elements.ts', `${tags.map((path) => `export * from './${path.slice(0, -3)}';\n`).join('')}\nexport * from './kit/elements/index';\nexport { createSoundMotion } from './kit/core/motion-sound';\nexport * from './svg/animations/index';\n`);
  for (const [path, code] of Object.entries(ENTRIES)) add(path, code);

  // アイコンと動きは専用の入口から読み込む。index.ts にも並べると、名前の一覧が長くなりすぎる
  const list = files.get('react.ts')!.replace(/^(?:\/\/.*|export \{.*|export \* from '\.\/(?:icons|motion)\/.*)\n/gm, '');
  const shared = ['core/index', 'react/context', 'react/Icon', 'react/LetforgeProvider'].map((path) => `export * from './kit/${path}';\n`);
  files.set('react.ts', shared.join('') + list);
  files.set('kit/core/engine.ts', ENGINE);
  files.set('kit/elements/draw-icon.ts', DRAW_ICON);
  files.set('svg/sets/index.ts', lazyIconSets(files.get('svg/sets/index.ts')!));
  return files;
}

/** 読み込む順に CSS をつなぐ。順番は、コピーした版をバンドラーがまとめたときと同じになる。 */
function collectStyles(files: ReadonlyMap<string, string>, entry: string): string[] {
  const seen = new Set<string>();
  const styles: string[] = [];
  const visit = (path: string) => {
    if (seen.has(path)) return;
    seen.add(path);
    if (path.endsWith('.css')) return void styles.push(path);
    for (const [, , specifier] of files.get(path)!.matchAll(IMPORT)) visit(resolveModule(files, path, specifier!));
  };
  visit(entry);
  return styles;
}

function resolveModule(files: ReadonlyMap<string, string>, from: string, specifier: string): string {
  const base = posix.join(posix.dirname(from), specifier);
  const found = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((path) => files.has(path));
  if (!found) throw new Error(`${from} が参照する ${specifier} がありません`);
  return found;
}

/** Node.js や、厳しい設定の TypeScript でも解決できるよう、拡張子まで書く。CSS は 1 つにまとめるので、読み込みを外す。 */
const portable = (files: ReadonlyMap<string, string>, path: string, code: string) =>
  code.replace(/^import '[^']+\.css';\n/gm, '').replace(IMPORT, (_, keyword: string, specifier: string) => {
    const to = posix.relative(posix.dirname(path), resolveModule(files, path, specifier)).replace(/\.tsx?$/, '.js');
    return `${keyword}'${to.startsWith('.') ? to : `./${to}`}'`;
  });

const exported = (name: string) => ({ types: `./dist/${name}.d.ts`, default: `./dist/${name}.js` });
const style = (name: string) => ({ types: './dist/css.d.ts', default: `./dist/${name}.css` });

/** package.json に書く入口。 */
export const LIBRARY_EXPORTS = {
  './react': exported('react'),
  './elements': exported('elements'),
  './icons': exported('icons'),
  './animations': exported('animations'),
  './motion': exported('motion'),
  './sound': exported('sound'),
  './inspector': exported('inspector'),
  './styles.css': style('styles'),
  './tokens.css': style('tokens'),
  './base.css': style('base'),
  ...Object.fromEntries(FRAMEWORKS.map((name) => [`./types/${name}`, { types: `./dist/editor/${name}.d.ts` }])),
  './custom-elements.json': './dist/editor/custom-elements.json',
  './vscode.json': './dist/editor/vscode.json',
  // `letforge eject` で取り出した部品だけが使う。互換性は約束しない
  './internal/*': exported('*'),
  './package.json': './package.json',
};

/** 読み込むだけで働くもの。ここにない物は、使わなければ利用者のビルドに残らない。 */
export const LIBRARY_SIDE_EFFECTS = ['./dist/*.css', './dist/elements.js', './dist/web-components/*.js'];

/** `out` に dist の中身を書き出す。 */
export function buildLibrary(out: string, sources: Sources = readSources()): void {
  const files = collectModules(sources);
  const cli = join(import.meta.dirname, '..');
  // React の型を見つけられるよう、このパッケージの中で組み立てる
  mkdirSync(join(cli, 'node_modules/.cache'), { recursive: true });
  const work = mkdtempSync(join(cli, 'node_modules/.cache/library-'));
  try {
    for (const [path, code] of files) {
      if (path.endsWith('.css')) continue;
      const target = join(work, 'src', path);
      mkdirSync(dirname(target), { recursive: true });
      // 説明の中の読み込み例も、パッケージの名前にする
      writeFileSync(target, portable(files, path, code).replaceAll("'./letforge/guidelines/inspector'", "'letforge/inspector'"));
    }
    writeFileSync(
      join(work, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          lib: ['ES2022', 'DOM', 'DOM.Iterable'],
          module: 'NodeNext',
          jsx: 'react-jsx',
          types: [],
          strict: true,
          exactOptionalPropertyTypes: true,
          noUncheckedIndexedAccess: true,
          verbatimModuleSyntax: true,
          skipLibCheck: true,
          declaration: true,
          rootDir: 'src',
          outDir: 'dist',
        },
        include: ['src'],
      }),
    );
    writeFileSync(join(work, 'package.json'), '{ "type": "module" }');
    execFileSync(process.execPath, [join(cli, 'node_modules/typescript/bin/tsc'), '-p', work], { stdio: 'inherit' });
    for (const name of readdirSync(join(work, 'dist'), { recursive: true, encoding: 'utf8' })) {
      if (!name.endsWith('.js')) continue;
      const path = join(work, 'dist', name);
      // tsc は JSX に「使わなければ捨ててよい」の印を付けない。ないと、使っていないアイコンもすべて残る
      writeFileSync(path, readFileSync(path, 'utf8').replace(/(?<![\w.])_jsxs?\(/g, '/*#__PURE__*/ $&'));
    }
    cpSync(join(work, 'dist'), out, { recursive: true });
  } finally {
    rmSync(work, { recursive: true, force: true });
  }

  // 図形そのものを型に書き出すと約 2.5 MB になる。名前だけが分かればよい
  for (const name of readdirSync(join(out, 'svg'), { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.d.ts')) continue;
    const path = join(out, 'svg', name);
    writeFileSync(path, readFileSync(path, 'utf8').replace(/: "<(?:[^"\\\n]|\\.)*";/g, ': string;'));
  }

  const elements = [...new Set(COMPONENT_NAMES.map(elementName))].sort().map((name) => `web-components/${name}`);
  for (const [name, text] of editorFiles(elements, (path) => files.get(`${path}.ts`)!, FRAMEWORKS)) {
    mkdirSync(join(out, 'editor'), { recursive: true });
    writeFileSync(join(out, name), name.endsWith('.json') ? text.replaceAll(/("(?:path|module)": "web-components\/[\w-]+)\.ts"/g, '$1.js"') : text.replace(/ from '(\.[^']+)'/g, " from '$1.js'"));
  }

  const tokens = files.get('theme/tokens.css')!;
  writeFileSync(join(out, 'tokens.css'), tokens);
  writeFileSync(join(out, 'base.css'), files.get('theme/base.css')!);
  writeFileSync(join(out, 'styles.css'), [tokens, ...collectStyles(files, 'react.ts').map((path) => files.get(path)!)].join('\n'));
  writeFileSync(join(out, 'css.d.ts'), 'export {};\n');
}
