import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESET_NAMES } from '../../kit/src/core/presets.ts';
import { failingPairs, resolveTokens, toHex } from '../../trellislet/src/guidelines/contrast.ts';
import { blankComments } from '../../trellislet/src/guidelines/css.ts';
import { MORE_PAIRS } from '../../trellislet/src/guidelines/high-contrast.ts';
import { brandCss, brandTokens, decodeBrand, encodeBrand, type Brand } from '../src/brand.ts';
import { readSources } from '../src/registry.ts';
import { createApp, createPackageApp, letforge, typecheck } from './helpers.ts';

const css = readSources().get('trellislet/src/theme/tokens.css')!;
const resolve = (text: string, attributes: Record<string, string>) =>
  Object.fromEntries([...resolveTokens([{ path: '', css: blankComments(text, { line: false }) }], attributes)].map(([name, { value }]) => [name, value]));
const config = (app: string) => JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8'));
const tokens = (app: string) => readFileSync(join(app, 'src/letforge/theme/tokens.css'), 'utf8');

describe('テーマのコード', () => {
  it('書いて読むと、同じ内容に戻る', () => {
    const brands: Brand[] = [
      { base: 'soft' },
      { base: 'soft', color: '#3366cc' },
      { base: 'wa', font: 'serif' },
      { base: 'brutal', color: '#000000', radius: 'square', font: 'sans', icon: 'outline', sound: 'dream' },
    ];
    for (const brand of brands) expect(decodeBrand(encodeBrand(brand))).toEqual(brand);
    expect(encodeBrand(brands[1]!)).toBe('1.soft.3366cc');
    expect(encodeBrand(brands[2]!)).toBe('1.wa._._.serif');
  });

  it.each([
    ['', 'テーマのコードではありません'],
    ['2.soft', '新しい版'],
    ['1.sofa', '元のテーマ'],
    ['1.soft.36c', '6 桁'],
    ['1.soft._.huge', '角丸'],
    ["1.soft._._._._.'", '効果音'],
    ['1.soft._._._._._.x', '余分'],
  ])('誤ったコード「%s」は、理由を返す', (code, reason) => expect(decodeBrand(code)).toContain(reason));

  it('渡してあるコードの色は、変わらない', () => {
    // 結果が変わるときは、計算を別の番号の形式として足し、ここは変えない
    const colors = ['1.minimal.ff7a00', '1.soft.3366cc', '1.cyber.00c2a8'].map((code) => brandTokens(css, decodeBrand(code) as Brand).colors.map(({ mode, accent }) => `${code} ${mode} ${Object.values(accent).join(' ')}`));
    expect(colors.flat()).toMatchInlineSnapshot(`
      [
        "1.minimal.ff7a00 light #e76f08 #fe8635 #000000 #fbe5d3 #aa4f01",
        "1.minimal.ff7a00 dark #ff7a00 #ffa169 #000000 #3d2511 #ff7a00",
        "1.soft.3366cc light #3366cc #1f50b5 #ffffff #d7e2f4 #2c5ec4",
        "1.soft.3366cc dark #4074db #548af3 #000000 #1f344a #6499ff",
        "1.cyber.00c2a8 light #0d9883 #35ae98 #000000 #cfe9e8 #077363",
        "1.cyber.00c2a8 dark #00c2a8 #3ad9be #000000 #092f33 #00c2a8",
      ]
    `);
  });
});

describe('ブランドの色', () => {
  const steps = [0, 128, 255];
  const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => toHex([r, g, b]))));

  it.each(PRESET_NAMES)('%s に、どんな色を選んでも、明暗と高コントラストの基準に届く', (base) => {
    for (const color of colors) {
      const all = `${css}\n${brandCss(css, { base, color })}`;
      for (const mode of ['light', 'dark']) {
        for (const [contrast, pairs] of [['normal', undefined], ['more', MORE_PAIRS]] as const) {
          const found = resolveTokens([{ path: '', css: blankComments(all, { line: false }) }], { 'data-theme': base, 'data-mode': mode, 'data-contrast': contrast });
          expect(failingPairs(found, pairs).map(({ fg, bg, ratio }) => `${color} ${mode} ${contrast} ${fg}/${bg} ${ratio}`)).toEqual([]);
        }
      }
    }
  });

  it('基準に届いている色は、変えずに使う', () => {
    expect(brandTokens(css, { base: 'minimal', color: '#0055aa' }).colors[0]!.accent['--tl-accent']).toBe('#0055aa');
  });

  it('ほかのテーマの見た目は変えない', () => {
    for (const base of PRESET_NAMES) {
      const all = `${css}\n${brandCss(css, { base, color: '#3366cc', radius: 'large', font: 'serif' })}`;
      for (const theme of PRESET_NAMES.filter((name) => name !== base)) {
        for (const mode of ['light', 'dark']) expect(resolve(all, { 'data-theme': theme, 'data-mode': mode })).toEqual(resolve(css, { 'data-theme': theme, 'data-mode': mode }));
      }
    }
  });
});

describe('--theme', () => {
  const code = '1.soft.3366cc.large.serif.duotone.felt';

  it('画面で見た結果と同じになり、更新しても残る', async () => {
    const app = createApp();
    const { code: exit, output } = letforge(app, 'add', 'button', '--with-sound', '--with-icons', '--theme', code);
    expect(exit).toBe(0);
    expect(config(app)).toMatchObject({ preset: 'soft', theme: code });
    expect(output).toContain('initial={themeSettings}');
    // 公開ページは、元の CSS の後ろに brandCss を重ねて見せている
    const shown = `${css}\n${brandCss(css, decodeBrand(code) as Brand)}`;
    for (const mode of ['light', 'dark']) {
      const attributes = { 'data-theme': 'soft', 'data-mode': mode };
      expect(resolve(tokens(app), attributes)).toEqual(resolve(shown, attributes));
      expect(resolve(tokens(app), attributes)['--tl-radius-md']).toBe('12px');
    }
    const before = tokens(app);
    expect(letforge(app, 'update').code).toBe(0);
    letforge(app, 'add', 'card');
    expect(tokens(app)).toBe(before);
    expect(readFileSync(join(app, 'src/letforge/index.ts'), 'utf8')).toContain("themeSettings = { preset: 'soft', icon: { variant: 'duotone' }, sound: 'felt' } as const");
    expect(letforge(app, 'status').output).toContain(code);
    expect(await typecheck(app)).toBe('');
  });

  it.each(['soft', 'minimal'] as const)('%s に固定しても、同じ見た目になる', (base) => {
    const own = encodeBrand({ base, color: '#3366cc', radius: 'small', icon: 'modern', sound: 'dream' });
    const [full, single] = [createApp(), createApp()];
    letforge(full, 'add', 'alert', '--with-sound', '--with-icons', '--theme', own);
    expect(letforge(single, 'add', 'alert', '--with-sound', '--with-icons', '--theme', own, '--single-preset').code).toBe(0);
    for (const mode of ['light', 'dark']) {
      for (const contrast of ['normal', 'more']) {
        const rest = { 'data-mode': mode, 'data-motion': 'none', 'data-contrast': contrast };
        expect(resolve(tokens(single), rest)).toEqual(resolve(tokens(full), { 'data-theme': base, ...rest }));
      }
    }
    expect(Object.keys(config(single).files)).toEqual(expect.arrayContaining(['sound-engine/themes/dream.ts', 'icons/sets/modern.tsx']));
  });

  it('Web Components 版では、入口に設定を書き込む', () => {
    const app = createApp();
    letforge(app, 'init', '--format', 'wc', '--theme', code);
    expect(readFileSync(join(app, 'src/letforge/index.ts'), 'utf8')).toContain("initial: { preset: 'soft', icon: { variant: 'duotone' }, sound: 'felt' }");
  });

  it('元のテーマに戻せて、誤った組み合わせは止める', () => {
    const app = createApp();
    letforge(app, 'init', '--theme', code);
    expect(letforge(app, 'init', '--preset', 'cyber', '--theme', code).code).toBe(2);
    expect(letforge(app, 'init', '--theme', '1.soft.zz').output).toContain('#/theme');
    expect(letforge(app, 'update', '--theme', 'none').output).toContain("{ preset: 'soft' }");
    expect(config(app)).not.toHaveProperty('theme');
    letforge(app, 'init', '--theme', code);
    letforge(app, 'update', '--preset', 'cyber');
    expect(config(app)).not.toHaveProperty('theme');
    const plain = createApp();
    letforge(plain, 'init', '--preset', 'cyber');
    expect(tokens(app)).toBe(tokens(plain));
  });

  it('パッケージで使うときは、CSS として書き出す', () => {
    const app = createPackageApp();
    expect(letforge(app, 'init', '--theme', code).output).toContain('tokens --format css --theme');
    expect(letforge(app, 'tokens', '--format', 'css').code).toBe(2);
    expect(letforge(app, 'tokens', '--format', 'css', '--theme', code, '--write', 'src/theme').code).toBe(0);
    expect(readFileSync(join(app, 'src/theme/brand.css'), 'utf8')).toBe(brandCss(css, decodeBrand(code) as Brand));
  });
});
