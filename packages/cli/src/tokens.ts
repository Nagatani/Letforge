/**
 * `letforge tokens`。tokens.css を、デザインの道具やほかの環境で読める JSON に変換する。
 * 画面（ハブ）からも使うので、ファイルの読み書きはしない。
 */
import { parseColor, resolveTokens, toHex } from '../../trellislet/src/guidelines/contrast.ts';
import { blankComments, parseCss, splitTop } from '../../trellislet/src/guidelines/css.ts';

/** dtcg は標準の形式。figma は、その中で Figma が読み込める値だけにしたもの。 */
export const TOKEN_FORMATS = ['dtcg', 'figma'] as const;
export type TokenFormat = (typeof TOKEN_FORMATS)[number];
export const MODES = ['light', 'dark'] as const;
export type Mode = (typeof MODES)[number];

const SCHEMA = 'https://www.designtokens.org/schemas/2025.10';
export const EXTENSION = 'io.github.nagatani.letforge';
const REM = 16;

interface Typed {
  $type: string;
  $value: unknown;
}
export type TokenTree = Record<string, unknown>;

/** tokens.css にあるテーマ。`--single-preset` で 1 つに絞っていれば、そのテーマだけになる。 */
export function themesIn(css: string, fallback: string): string[] {
  // 動きの規則にもテーマの名前が出てくるので、色を決めている所だけを見る
  const names = parseCss(blankComments(css, { line: false }))
    .filter(({ declarations }) => declarations.some(({ prop }) => prop === '--tl-bg'))
    .flatMap(({ selectors }) => [...selectors.join().matchAll(/\[data-theme='([\w-]+)'\]/g)].map(([, name]) => name!));
  return names.length > 0 ? [...new Set(names)] : [fallback];
}

const round = (value: number) => Number(value.toFixed(5));

type Quantity = { value: number; unit: '' | 'px' | 'ms' };

/** `calc()` `max()` `min()` を計算する。1rem は 16px とする。計算できなければ null。 */
function evaluate(text: string): Quantity | null {
  const tokens = text.match(/[\d.]+(?:e-?\d+)?[a-z%]*|[a-z-]+\(|[-+*/(),]|\S/gi) ?? [];
  let at = 0;
  const fail = () => {
    throw new SyntaxError(text);
  };
  const same = (a: Quantity, b: Quantity) => (a.unit === b.unit ? a.unit : fail()) as Quantity['unit'];
  const sum = (): Quantity => {
    let left = product();
    while (tokens[at] === '+' || tokens[at] === '-') {
      const sign = tokens[at++] === '+' ? 1 : -1;
      const right = product();
      left = { value: left.value + sign * right.value, unit: same(left, right) };
    }
    return left;
  };
  const product = (): Quantity => {
    let left = atom();
    while (tokens[at] === '*' || tokens[at] === '/') {
      const times = tokens[at++] === '*';
      const right = atom();
      if (right.unit && (!times || left.unit)) fail();
      left = { value: times ? left.value * right.value : left.value / right.value, unit: left.unit || right.unit };
    }
    return left;
  };
  const atom = (): Quantity => {
    const token = tokens[at++] ?? fail()!;
    if (token === '-') {
      const { value, unit } = atom();
      return { value: -value, unit };
    }
    if (token === '(' || token === 'calc(' || token === 'max(' || token === 'min(') {
      let result = sum();
      while (tokens[at] === ',') {
        at += 1;
        const next = sum();
        result = { value: token === 'max(' ? Math.max(result.value, next.value) : Math.min(result.value, next.value), unit: same(result, next) };
      }
      if (tokens[at++] !== ')') fail();
      return result;
    }
    const number = /^([\d.]+)(px|rem|ms|s)?$/.exec(token) ?? fail()!;
    const scale = { px: 1, rem: REM, ms: 1, s: 1000 }[number[2] ?? 'px']!;
    return { value: Number(number[1]) * scale, unit: number[2] ? (number[2].endsWith('s') ? 'ms' : 'px') : '' };
  };
  try {
    const result = sum();
    return at === tokens.length ? result : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function color(text: string) {
  const alpha = text === 'transparent' ? 0 : Number(/^rgb\(\s*\d+ \d+ \d+ \/ ([\d.]+)\)$/.exec(text)?.[1] ?? 1);
  const rgb = text === 'transparent' ? ([0, 0, 0] as [number, number, number]) : parseColor(text.replace(/ \/ [\d.]+\)$/, ')'));
  if (!rgb) return null;
  return { colorSpace: 'srgb', components: rgb.map((channel) => round(channel / 255)), alpha, hex: toHex(rgb) };
}

const length = ({ value, unit }: Quantity, rem: boolean) =>
  unit === 'ms' ? null : rem ? { value: round(value / REM), unit: 'rem' } : { value: round(value), unit: 'px' };

function shadow(text: string) {
  const zero = { value: 0, unit: 'px' };
  if (text === 'none') return { color: color('transparent'), offsetX: zero, offsetY: zero, blur: zero, spread: zero };
  const layers = splitTop(text, /,/).map((layer) => {
    const parts = splitTop(layer, /\s/).filter(Boolean);
    const inset = parts[0] === 'inset';
    if (inset) parts.shift();
    const fill = color(parts.pop() ?? '');
    const sizes = parts.map((part) => evaluate(part));
    if (!fill || sizes.length < 2 || sizes.length > 4 || sizes.includes(null)) return null;
    const [offsetX, offsetY, blur = zero, spread = zero] = sizes.map((size) => length(size!, false));
    return { color: fill, offsetX, offsetY, blur, spread, ...(inset && { inset }) };
  });
  if (layers.includes(null)) return null;
  return layers.length === 1 ? layers[0] : layers;
}

/** CSS の値を、型の付いた値にする。標準の形式で表せなければ null。 */
function typed(name: string, value: string): Typed | null {
  const make = ($type: string, $value: unknown) => ($value === null ? null : { $type, $value });
  if (/^--tl-font(?:-|$)/.test(name)) return make('fontFamily', splitTop(value, /,/).map((family) => family.trim().replace(/^(['"])(.*)\1$/, '$2')));
  if (name.startsWith('--tl-shadow-')) return make('shadow', shadow(value));
  const paint = color(value);
  if (paint) return make('color', paint);
  const bezier = /^cubic-bezier\(([^()]+)\)$/.exec(value);
  if (bezier) return make('cubicBezier', bezier[1]!.split(',').map(Number));
  const quantity = evaluate(value);
  if (!quantity) return null;
  if (quantity.unit === 'ms') return make('duration', { value: round(quantity.value), unit: 'ms' });
  if (quantity.unit === 'px') return make('dimension', length(quantity, value.includes('rem')));
  return make(name.startsWith('--tl-weight-') ? 'fontWeight' : 'number', round(quantity.value));
}

/** Figma が読み込める値に直す。対応していない型は null。 */
function forFigma({ $type, $value }: Typed): Typed | null {
  if ($type === 'color' || $type === 'number') return { $type, $value };
  if ($type === 'fontWeight') return { $type: 'number', $value };
  if ($type === 'fontFamily') return { $type, $value: ($value as string[]).find((family) => !/^(?:system-ui|-apple-system|ui-\w+|serif|sans-serif|monospace)$/.test(family)) ?? ($value as string[])[0] };
  const { value, unit } = $value as { value: number; unit: string };
  if ($type === 'dimension') return { $type, $value: { value: round(unit === 'rem' ? value * REM : value), unit: 'px' } };
  if ($type === 'duration') return { $type, $value: { value: round(value / 1000), unit: 's' } };
  return null;
}

/** 1 つのテーマ × 明暗を、JSON にする値へ変換する。 */
export function exportTokens(css: string, { theme, mode, format = 'dtcg' }: { theme: string; mode: Mode; format?: TokenFormat }): TokenTree {
  const values = new Map([...resolveTokens([{ path: '', css: blankComments(css, { line: false }) }], { 'data-theme': theme, 'data-mode': mode })].map(([name, { value }]) => [name, value.replace(/\s+/g, ' ').trim()]));
  const expand = (value: string, depth = 0): string =>
    depth > 20 ? value : value.replace(/var\((--[\w-]+)\)/g, (all, name: string) => (values.has(name) ? expand(values.get(name)!, depth + 1) : all));

  const tokens = new Map<string, Typed>();
  const cssOnly: Record<string, string> = {};
  for (const [name, value] of values) {
    const standard = typed(name, expand(value));
    const token = standard && format === 'figma' ? forFigma(standard) : standard;
    if (token) tokens.set(name, token);
    else cssOnly[name] = expand(value);
  }

  const tree: TokenTree = {
    ...(format === 'dtcg' && { $schema: `${SCHEMA}/format.json` }),
    $description: `Letforge の ${theme} テーマ（${mode === 'dark' ? '暗い' : '明るい'}表示）`,
    $extensions: { [EXTENSION]: { theme, mode, cssOnly } },
  };
  for (const [name, token] of tokens) {
    const target = /^var\((--[\w-]+)\)$/.exec(values.get(name)!)?.[1];
    const aliased = target && tokens.get(target);
    const $value = aliased && aliased.$type === token.$type ? `{${token.$type}.${target.replace(/^--(?:tl-)?/, '')}}` : token.$value;
    const group = (tree[token.$type] ??= {}) as TokenTree;
    group[name.replace(/^--(?:tl-)?/, '')] = { $type: token.$type, $value };
  }
  return tree;
}

export const tokenFileName = (theme: string, mode: Mode) => `${theme}-${mode}.tokens.json`;

/** 書き出すファイルの一式。標準の形式では、テーマを切り替えるための resolver も付ける。 */
export function tokenFiles(css: string, themes: readonly string[], modes: readonly Mode[], format: TokenFormat): Map<string, string> {
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  const all = themes.flatMap((theme) => modes.map((mode) => ({ theme, mode })));
  const files = new Map(all.map(({ theme, mode }) => [tokenFileName(theme, mode), json(exportTokens(css, { theme, mode, format }))]));
  // 切り替えるものが 1 つだけのときは、要らない
  if (format === 'dtcg' && all.length > 1) {
    const name = ({ theme, mode }: (typeof all)[number]) => `${theme}-${mode}`;
    files.set(
      'letforge.resolver.json',
      json({
        $schema: `${SCHEMA}/resolver.json`,
        name: 'Letforge',
        version: '2025.10',
        modifiers: { appearance: { description: 'テーマと明暗の組', contexts: Object.fromEntries(all.map((item) => [name(item), [{ $ref: tokenFileName(item.theme, item.mode) }]])), default: name(all[0]!) } },
        resolutionOrder: [{ $ref: '#/modifiers/appearance' }],
      }),
    );
  }
  return files;
}
