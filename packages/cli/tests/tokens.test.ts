import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveTokens } from '../../trellislet/src/guidelines/contrast.ts';
import { blankComments } from '../../trellislet/src/guidelines/css.ts';
import { PRESET_NAMES } from '../../kit/src/core/presets.ts';
import { readSources } from '../src/registry.ts';
import { EXTENSION, exportTokens, MODES, type TokenTree } from '../src/tokens.ts';
import { createApp, letforge } from './helpers.ts';

const css = readSources().get('trellislet/src/theme/tokens.css')!;
type Token = { $type: string; $value: any };
const groups = (tree: TokenTree) => Object.entries(tree).filter(([name]) => !name.startsWith('$')) as Array<[string, Record<string, Token>]>;
const find = (tree: any, value: unknown): any => {
  const path = typeof value === 'string' ? /^\{(.+)\}$/.exec(value)?.[1] : undefined;
  return path ? find(tree, path.split('.').reduce((node, key) => node[key], tree).$value) : value;
};

/** JSON の値を CSS に戻す。 */
function toCss($type: string, value: any): string {
  const size = ({ value: number, unit }: { value: number; unit: string }) => `${number}${unit}`;
  const paint = ({ components, alpha }: { components: number[]; alpha: number }) => `rgb(${components.map((channel) => Math.round(channel * 255)).join(' ')} / ${alpha})`;
  if ($type === 'color') return paint(value);
  if ($type === 'cubicBezier') return `cubic-bezier(${value.join(', ')})`;
  if ($type === 'fontFamily') return value.map((name: string) => (/^[\w-]+$/.test(name) ? name : `'${name}'`)).join(', ');
  if ($type === 'shadow')
    return [value].flat().map((layer: any) => [layer.inset && 'inset', size(layer.offsetX), size(layer.offsetY), size(layer.blur), size(layer.spread), paint(layer.color)].filter(Boolean).join(' ')).join(', ');
  return typeof value === 'object' ? size(value) : String(value);
}

describe('letforge tokens', () => {
  const all = PRESET_NAMES.flatMap((theme) => MODES.map((mode) => [theme, mode] as const));

  it.each(all)('%s の %s で、すべてのトークンが、型の付いた値か CSS だけの値のどちらかになる', (theme, mode) => {
    const source = resolveTokens([{ path: '', css: blankComments(css, { line: false }) }], { 'data-theme': theme, 'data-mode': mode });
    const tree = exportTokens(css, { theme, mode });
    const typed = groups(tree).flatMap(([type, tokens]) => Object.entries(tokens).map(([name, token]) => [name, type, token] as const));
    const { cssOnly } = (tree.$extensions as any)[EXTENSION];
    expect([...typed.map(([name]) => `--tl-${name}`), ...Object.keys(cssOnly)].sort()).toEqual([...source.keys()].sort());
    // 表せるはずの値が、黙って CSS だけの値に回らない
    for (const [name, value] of Object.entries(cssOnly)) expect(`${name}: ${value}`).toMatch(/em\b|solid|dashed|dotted|double|filter|steps\(|scale: [\d.]+ [\d.]+$/);

    const normal = (text: string) =>
      text
        .replace(/#([\da-f]{2})([\da-f]{2})([\da-f]{2})\b/gi, (_, ...hex: string[]) => `rgb(${hex.slice(0, 3).map((part) => Number.parseInt(part, 16)).join(' ')} / 1)`)
        .replace(/^transparent$/, 'rgb(0 0 0 / 0)');
    for (const [name, type, { $type, $value }] of typed) {
      expect($type).toBe(type);
      const original = source.get(`--tl-${name}`)!.value.replace(/\s+/g, ' ');
      const back = toCss($type, find(tree, $value));
      // 計算や参照のない値は、CSS に戻すと元と同じになる。影は、省いた長さを補って比べる
      if (/var\(|calc|max\(|^none$/.test(original)) continue;
      if ($type === 'shadow') {
        const tidy = (text: string) => normal(text).replace(/(?<![\w.#(/-])0px(?= )/g, '0').replace(/ 0(?= rgb)/g, '').replace(/ 0(?= rgb)/g, '');
        expect(tidy(back), name).toBe(tidy(original));
      } else expect(back, name).toBe(normal(original));
    }
  });

  it('計算する値は既定の大きさに直し、参照は別名のまま残す', () => {
    const { dimension, duration } = exportTokens(css, { theme: 'minimal', mode: 'light' }) as any;
    expect(dimension['text-xs'].$value).toEqual({ value: 0.75, unit: 'rem' });
    expect(dimension['control-md'].$value).toEqual({ value: 2.25, unit: 'rem' });
    expect(dimension['text-body'].$value).toBe('{dimension.text-lg}');
    expect(duration['exit-duration'].$value).toEqual({ value: 160, unit: 'ms' });
  });

  it('figma では、px・秒・1 つの書体だけにし、読み込めない型を除く', () => {
    for (const [theme, mode] of all) {
      for (const [type, tokens] of groups(exportTokens(css, { theme, mode, format: 'figma' }))) {
        expect(['color', 'dimension', 'duration', 'fontFamily', 'number']).toContain(type);
        for (const { $value } of Object.values(tokens)) {
          if (typeof $value === 'string' && $value.startsWith('{')) continue;
          if (type === 'dimension') expect($value.unit).toBe('px');
          if (type === 'duration') expect($value.unit).toBe('s');
          if (type === 'fontFamily') expect($value).toEqual(expect.any(String));
        }
      }
    }
  });

  it('テーマと明暗ごとのファイルと、切り替えの定義を書き込む', () => {
    const app = createApp();
    expect(letforge(app, 'tokens', '--write', 'design').code).toBe(0);
    const files = readdirSync(join(app, 'design'));
    expect(files).toHaveLength(17);
    const resolver = JSON.parse(readFileSync(join(app, 'design/letforge.resolver.json'), 'utf8'));
    for (const [{ $ref }] of Object.values<any>(resolver.modifiers.appearance.contexts)) expect(files).toContain($ref);
    expect(resolver.modifiers.appearance.contexts).toHaveProperty(resolver.modifiers.appearance.default);
  });

  it('プロジェクトの中では、置いてあるテーマと、変えた色を使う', () => {
    const app = createApp();
    letforge(app, 'init', '--preset', 'soft', '--single-preset');
    const { code, output } = letforge(app, 'tokens', '--mode', 'dark');
    expect(code).toBe(0);
    expect(JSON.parse(output).$extensions[EXTENSION]).toMatchObject({ theme: 'soft', mode: 'dark' });
    expect(letforge(app, 'tokens', '--preset', 'cyber').code).toBe(2);
    expect(letforge(app, 'tokens', '--write', 'one', '--mode', 'dark').code).toBe(0);
    expect(existsSync(join(app, 'one/letforge.resolver.json'))).toBe(false);
  });
});
