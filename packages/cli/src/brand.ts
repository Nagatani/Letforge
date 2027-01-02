/**
 * ブランドの色などから作るテーマ。短いコードにまとめ、画面（ハブ）と CLI の両方で同じ結果にする。
 * 画面からも使うので、ファイルの読み書きはしない。
 */
import { PRESET_NAMES, PRESETS, ICON_VARIANTS, type IconVariant, type PresetName } from '../../kit/src/core/presets.ts';
import { contrast, parseColor, resolveTokens, toHex, tokenColor, type Rgb, type TokenValue } from '../../trellislet/src/guidelines/contrast.ts';
import { blankComments } from '../../trellislet/src/guidelines/css.ts';
import { moreContrast } from '../../trellislet/src/guidelines/high-contrast.ts';
import { THEMES as SOUND_THEMES } from '../../plucklet/src/sound-engine/catalog.ts';

/** 角丸の大きさ。sm・md・lg・full の順。 */
const RADII = { square: [0, 0, 0, 0], small: [2, 3, 4, 999], medium: [4, 6, 10, 999], large: [8, 12, 20, 999] } as const;
const FONTS = {
  sans: "system-ui, -apple-system, 'Segoe UI', 'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic UI', sans-serif",
  round: "'Hiragino Maru Gothic ProN', 'Zen Maru Gothic', 'BIZ UDPGothic', Meiryo, system-ui, sans-serif",
  serif: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', Georgia, 'Times New Roman', serif",
} as const;
export type Radius = keyof typeof RADII;
export type Font = keyof typeof FONTS;
export const RADIUS_NAMES = Object.keys(RADII) as Radius[];
export const FONT_NAMES = Object.keys(FONTS) as Font[];
type SoundName = (typeof PRESETS)[PresetName]['sound'];
const SOUND_NAMES = SOUND_THEMES as readonly SoundName[];

/** 省いた項目は、元のテーマのままにする。 */
export interface Brand {
  base: PresetName;
  /** `#rrggbb` */
  color?: string;
  radius?: Radius;
  font?: Font;
  icon?: IconVariant;
  sound?: SoundName;
}

// ---------- コード ----------

/** 計算方法を変えるときは番号を増やし、前の番号の計算も残す。渡してあるコードの色が変わらないようにするため。 */
const CURRENT = '1';
const KEEP = '_';

/** 例: `1.soft.3366cc.large.serif.duotone.felt`。後ろの省略は書かない。 */
export function encodeBrand({ base, color, radius, font, icon, sound }: Brand): string {
  const parts = [CURRENT, base, color?.replace('#', '').toLowerCase(), radius, font, icon, sound].map((part) => part ?? KEEP);
  while (parts.at(-1) === KEEP) parts.pop();
  return parts.join('.');
}

/** 読めないコードなら、理由を文で返す。 */
export function decodeBrand(code: string): Brand | string {
  const [version, base, color = KEEP, radius = KEEP, font = KEEP, icon = KEEP, sound = KEEP, ...rest] = code.trim().split('.');
  if (version !== CURRENT) return /^\d+$/.test(version!) ? `新しい版の Letforge で作ったコードです（形式 ${version}）` : 'テーマのコードではありません。例: 1.soft.3366cc';
  const wrong = (name: string, value: string, allowed: readonly string[]) => (value === KEEP || allowed.includes(value) ? '' : `${name}が正しくありません: ${value}（${allowed.join(' / ')}）`);
  const reason =
    (PRESET_NAMES.includes(base as PresetName) ? '' : `元のテーマが正しくありません: ${base}`) ||
    (color === KEEP || /^[\da-f]{6}$/i.test(color) ? '' : `色は 6 桁の 16 進数で書いてください: ${color}`) ||
    wrong('角丸', radius, RADIUS_NAMES) ||
    wrong('書体', font, FONT_NAMES) ||
    wrong('アイコン', icon, ICON_VARIANTS) ||
    wrong('効果音', sound, SOUND_NAMES) ||
    (rest.length > 0 ? `余分な項目があります: ${rest.join('.')}` : '');
  if (reason) return reason;
  const keep = <T>(value: string) => (value === KEEP ? undefined : (value as T));
  const brand = { base, color: keep(color) && `#${color.toLowerCase()}`, radius: keep(radius), font: keep(font), icon: keep(icon), sound: keep(sound) };
  return Object.fromEntries(Object.entries(brand).filter(([, value]) => value !== undefined)) as unknown as Brand;
}

/** 画面の Provider などに渡す、最初の設定。 */
export const brandSettings = ({ base, icon, sound }: Brand) => ({ preset: base, ...(icon && { icon: { variant: icon } }), ...(sound && { sound }) });

// ---------- 色（形式 1） ----------

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** 明るさ・鮮やかさ・色相（OKLCH）。明るさだけを変えても、色味が変わって見えにくい。 */
function toLch(rgb: Rgb): [number, number, number] {
  const [r, g, b] = rgb.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const c = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, c), Math.atan2(c, a)];
}

function fromLch(lightness: number, chroma: number, hue: number): Rgb {
  // 画面で出せない鮮やかさは、出せるところまで下げる
  for (let scale = 1; ; scale -= 0.02) {
    const [a, b] = [Math.max(0, scale) * chroma * Math.cos(hue), Math.max(0, scale) * chroma * Math.sin(hue)];
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const linear = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (scale > 0 && linear.some((value) => value < -0.0005 || value > 1.0005)) continue;
    return linear.map((value) => Math.round(255 * (clamp(value) <= 0.0031308 ? clamp(value) * 12.92 : 1.055 * clamp(value) ** (1 / 2.4) - 0.055))) as Rgb;
  }
}

/** 色味を保ち、条件に合うまで明るさだけを変える。もとの色に近いほうから試す。 */
function nearest(color: Rgb, passes: (color: Rgb) => boolean): Rgb {
  if (passes(color)) return color;
  const [lightness, chroma, hue] = toLch(color);
  for (let step = 1; step <= 200; step += 1) {
    for (const next of [lightness - step / 200, lightness + step / 200]) {
      if (next < 0 || next > 1) continue;
      const candidate = fromLch(next, chroma, hue);
      if (passes(candidate)) return candidate;
    }
  }
  throw new Error(`${toHex(color)} に近い、読みやすい色が見つかりません`);
}

/** 1 つのテーマ × 明暗の、アクセント色の一式。 */
function accentColors(tokens: ReadonlyMap<string, TokenValue>, brand: Rgb): Record<string, string> {
  const of = (name: string) => tokenColor(tokens, `--tl-${name}`)!;
  const reaches = (min: number, ...others: Rgb[]) => (color: Rgb) => others.every((other) => contrast(color, other) >= min);
  const surfaces = ['bg', 'surface', 'surface-raised'].map(of);
  const accent = nearest(brand, reaches(3, ...surfaces));
  // 白と黒のどちらかは、どんな色の上でも 4.5:1 に届く
  const on = contrast(WHITE, accent) >= 4.5 ? WHITE : BLACK;
  const [lightness, chroma, hue] = toLch(accent);
  const shift = on === WHITE ? -0.07 : 0.07;
  const hovers = [shift, -shift, shift / 2, -shift / 2].map((by) => fromLch(Math.min(1, Math.max(0, lightness + by)), chroma, hue));
  const hover = hovers.find((color) => contrast(on, color) >= 4.5 && toHex(color) !== toHex(accent)) ?? accent;
  // 淡い面。上に載る文字が読めるところまで薄くする
  const surface = of('surface');
  let soft = surface;
  for (let amount = 0.18; amount > 0; amount -= 0.01) {
    const mixed = surface.map((channel, i) => Math.round(channel + (accent[i]! - channel) * amount)) as Rgb;
    if (!reaches(4.5, of('text'), of('text-muted'))(mixed)) continue;
    soft = mixed;
    break;
  }
  const text = nearest(accent, reaches(4.5, soft, surface, of('bg')));
  return Object.fromEntries(Object.entries({ accent, 'accent-hover': hover, 'on-accent': on, 'accent-soft': soft, 'accent-text': text }).map(([name, color]) => [`--tl-${name}`, toHex(color)]));
}

const MODES = ['light', 'dark'] as const;

/** 元の tokens.css に重ねる値。 */
export function brandTokens(css: string, brand: Brand) {
  const source = [{ path: '', css: blankComments(css, { line: false }) }];
  const shape: Record<string, string> = {
    ...(brand.radius && Object.fromEntries((['sm', 'md', 'lg', 'full'] as const).map((size, i) => [`--tl-radius-${size}`, `${RADII[brand.radius!][i]}px`]))),
    ...(brand.font && { '--tl-font': FONTS[brand.font], '--tl-font-heading': FONTS[brand.font] }),
  };
  const colors = brand.color
    ? MODES.map((mode) => {
        const tokens = resolveTokens(source, { 'data-theme': brand.base, 'data-mode': mode });
        const accent = accentColors(tokens, parseColor(brand.color!)!);
        const merged = new Map([...tokens, ...Object.entries(accent).map(([name, value]) => [name, { value, path: '', index: 0 }] as const)]);
        // 重ねる値は元の高コントラストの色より後ろに来るので、アクセント色はすべて書く。ほかの色は、変わるものだけを書く
        const before = moreContrast(tokens);
        const more = { ...accent, ...Object.fromEntries([...moreContrast(merged)].filter(([name, value]) => name in accent || value !== before.get(name))) };
        return { mode, accent, more };
      })
    : [];
  return { shape, colors };
}

/**
 * 元の tokens.css の後ろに置く CSS。
 * 元のテーマを選んでいるときだけ効く。`single` なら、テーマの指定に関係なく効く。
 */
export function brandCss(css: string, brand: Brand, { single = false, code = encodeBrand(brand) } = {}): string {
  const { shape, colors } = brandTokens(css, brand);
  const theme = single ? '' : brand.base === 'minimal' ? '' : `[data-theme='${brand.base}']`;
  // minimal は、テーマを指定していないときにも当てる
  const others = !single && brand.base === 'minimal' ? "[data-theme]:not([data-theme='minimal'])" : '';
  const selector = (mode: 'light' | 'dark' | undefined, setting = '') => {
    const nots = [mode === 'light' && "[data-mode='dark']", others].filter(Boolean).join(', ');
    const own = `${setting && `[data-contrast='${setting}']`}${theme}${mode === 'dark' ? "[data-mode='dark']" : ''}`;
    // 何も条件がなければ、テーマや明暗を指定した入れ子の要素にも当てる
    return `:where(${own || ':is(:root, [data-theme], [data-mode])'}${nots && `:not(${nots})`})`;
  };
  const block = (at: string, values: Record<string, string>, indent = '') =>
    Object.keys(values).length === 0 ? '' : `${indent}${at} {\n${Object.entries(values).map(([name, value]) => `${indent}  ${name}: ${value};\n`).join('')}${indent}}\n`;
  return [
    `/* ---------- 自分のテーマ：${code}。letforge が書き出したもの ---------- */\n`,
    block(selector(undefined), shape),
    ...colors.flatMap(({ mode, accent, more }) => [block(selector(mode), accent), block(selector(mode, 'more'), more)]),
    colors.length > 0 ? `@media (prefers-contrast: more) {\n${colors.map(({ mode, more }) => block(selector(mode, 'auto'), more, '  ')).join('\n')}}\n` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
