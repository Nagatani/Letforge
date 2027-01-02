import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseAdd, run } from '../src/cli.ts';
import { buildAddCommand } from '../src/command.ts';
import { FORMATS } from '../src/names.ts';
import { describe as describeCatalog, readSources } from '../src/registry.ts';
import { resolveTokens } from '../../trellislet/src/guidelines/contrast.ts';
import { blankComments } from '../../trellislet/src/guidelines/css.ts';
import { PRESET_NAMES } from '../../kit/src/core/presets.ts';
import { createApp, letforge } from './helpers.ts';

const at = (app: string, path: string) => join(app, 'src/letforge', path);
const read = (app: string, path: string) => readFileSync(at(app, path), 'utf8');
const config = (app: string) => JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8'));

describe('init', () => {
  it('トークンと共通のファイルだけを置き、音とアイコンの本体は含めない', () => {
    const app = createApp();
    expect(letforge(app, 'init', '--preset', 'soft').code).toBe(0);
    for (const path of ['theme/tokens.css', 'theme/base.css', 'components/lib/cx.ts', 'kit/react/LetforgeProvider.tsx', 'index.ts']) {
      expect(existsSync(at(app, path)), path).toBe(true);
    }
    expect(existsSync(at(app, 'sound-engine'))).toBe(false);
    expect(existsSync(at(app, 'icons'))).toBe(false);
    expect(config(app)).toMatchObject({ dir: 'src/letforge', format: 'react-modules', preset: 'soft' });
  });

  it('書き出し先を選べる。プロジェクトの外には書けない', () => {
    const app = createApp();
    expect(letforge(app, 'init', '--dir', './app/ui/').code).toBe(0);
    expect(existsSync(join(app, 'app/ui/theme/tokens.css'))).toBe(true);
    const other = createApp();
    for (const dir of ['../outside', '/tmp/x', '.', 'a/../..']) {
      expect(letforge(other, 'init', '--dir', dir).code, dir).toBe(2);
    }
    expect(existsSync(join(other, 'letforge.json'))).toBe(false);
  });
});

describe('add', () => {
  it('指定した部品と、その依存だけをコピーする', () => {
    const app = createApp();
    expect(letforge(app, 'add', 'Button').code).toBe(0);
    const files = readdirSync(at(app, 'components'), { recursive: true, encoding: 'utf8' }).sort();
    expect(files).toEqual(['Button.module.css', 'Button.tsx', 'IconSetProvider.tsx', 'lib', 'lib/cx.ts', 'lib/icons.tsx']);
    expect(read(app, 'index.ts')).toContain("export * from './components/Button';");
  });

  it('--with-icons は、使うアイコンだけをコピーする', () => {
    const app = createApp();
    letforge(app, 'add', 'alert', '--with-icons', '--icons', 'bell');
    const names = [...read(app, 'icons/icons.tsx').matchAll(/export const (\w+)/g)].map((match) => match[1]);
    expect(names).toEqual(['AlertTriangleIcon', 'BellIcon', 'CheckCircleIcon', 'InfoIcon', 'XCircleIcon']);
    for (const file of ['icons/switchable.tsx', 'icons/sets/retro.tsx']) {
      expect([...read(app, file).matchAll(/export const (\w+)/g)].map((match) => match[1]), file).toEqual(names);
    }
    expect(existsSync(at(app, 'sound-engine'))).toBe(false);
  });

  it.each(['react-modules', 'wc'])('%s：アニメーションは選んだ絵だけ、動きは本体だけをコピーする', (format) => {
    const app = createApp();
    expect(letforge(app, 'add', '--animations', 'loader-ring,typing', '--with-motion', '--format', format).code).toBe(0);
    const files = readdirSync(at(app, 'icons'), { recursive: true, encoding: 'utf8' }).filter((name) => /\.tsx?$/.test(name)).sort();
    const code = read(app, format === 'wc' ? 'icons/animations/data.ts' : 'icons/animations.tsx');
    // アイコンやイラストの本体は付いてこない
    expect(files).toEqual(format === 'wc' ? ['animations/data.ts', 'animations/index.ts', 'wrap.ts'] : ['animations.tsx', 'create-animation.tsx', 'create.tsx']);
    expect(code).toContain('gl-loader-ring');
    expect(code).toContain('gl-typing');
    expect(code).not.toContain('gl-uploading');
    expect(existsSync(at(app, 'motion/animate.ts'))).toBe(true);
    expect(existsSync(at(app, 'motion/react.tsx'))).toBe(format !== 'wc');
    // あとから部品を足しても外れない
    letforge(app, 'add', 'button');
    expect(config(app)).toMatchObject({ animations: ['loader-ring', 'typing'], motion: true });
    expect(read(app, 'index.ts')).toContain("export * from './motion/index';");
  });

  it('animations と motion のない、以前の letforge.json も読める', () => {
    const app = createApp();
    letforge(app, 'init');
    const { animations, motion, ...old } = config(app);
    expect([animations, motion]).toEqual([[], false]);
    writeFileSync(join(app, 'letforge.json'), JSON.stringify(old));
    expect(letforge(app, 'add', 'button').code).toBe(0);
    expect(existsSync(at(app, 'motion'))).toBe(false);
  });

  it('--with-icons は、関連アイコンのない部品でも、内側のアイコンを切り替えられるようにする', () => {
    const app = createApp();
    letforge(app, 'add', 'ledger-table', 'menu', '--with-icons');
    expect(existsSync(at(app, 'components/icon-sets/retro.tsx'))).toBe(true);
    expect(existsSync(at(app, 'icons'))).toBe(false);
    letforge(app, 'add', 'badge');
    expect(read(app, 'kit/react/ui-icons.ts')).toContain('icon-sets/retro');
  });

  it('--single-preset は指定プリセットのアイコンセット・効果音テーマだけをコピーする', () => {
    const wcSoft = createApp();
    expect(
      letforge(wcSoft, 'add', 'button', 'alert', '--format', 'wc', '--with-sound', '--with-icons', '--preset', 'soft', '--single-preset')
        .code,
    ).toBe(0);
    expect(readdirSync(at(wcSoft, 'sound-engine/themes')).sort()).toEqual(['index.ts', 'organic.ts']);
    expect(existsSync(at(wcSoft, 'icons/sets/retro.ts'))).toBe(false);
    expect(existsSync(at(wcSoft, 'web-components/icon-sets/retro.ts'))).toBe(false);
    expect(config(wcSoft)).toMatchObject({ preset: 'soft', singlePreset: true });

    // あとから部品を足しても singlePreset が引き継がれる
    expect(letforge(wcSoft, 'add', 'switch').code).toBe(0);
    expect(readdirSync(at(wcSoft, 'sound-engine/themes')).sort()).toEqual(['index.ts', 'organic.ts']);

    const reactBrutal = createApp();
    expect(
      letforge(
        reactBrutal,
        'add',
        'button',
        'alert',
        '--with-sound',
        '--with-icons',
        '--preset',
        'brutal',
        '--single-preset',
      ).code,
    ).toBe(0);
    expect(readdirSync(at(reactBrutal, 'sound-engine/themes')).sort()).toEqual(['index.ts', 'retro.ts']);
    expect(readdirSync(at(reactBrutal, 'icons/sets')).sort()).toEqual(['create.tsx', 'retro.tsx']);
    expect(readdirSync(at(reactBrutal, 'components/icon-sets')).sort()).toEqual(['retro.tsx']);
  });

  it.each(PRESET_NAMES)('--single-preset の tokens.css は、%s の見た目を変えずに、ほかのテーマを除く', (preset) => {
    const [full, single] = [createApp(), createApp()];
    letforge(full, 'init', '--preset', preset);
    letforge(single, 'init', '--preset', preset, '--single-preset');
    const resolve = (app: string, attributes: Record<string, string>) => {
      const css = blankComments(read(app, 'theme/tokens.css'), { line: false });
      return Object.fromEntries([...resolveTokens([{ path: 'tokens.css', css }], attributes)].map(([name, { value }]) => [name, value]).sort());
    };
    for (const mode of ['light', 'dark']) {
      for (const motion of ['none', 'soft']) {
        const attributes = { 'data-theme': preset, 'data-mode': mode, 'data-motion': motion };
        const tokens = resolve(single, attributes);
        expect(Object.keys(tokens).length).toBeGreaterThan(80);
        expect(tokens).toEqual(resolve(full, attributes));
        // data-theme を書かなくても、固定したテーマになる
        expect(resolve(single, { 'data-mode': mode, 'data-motion': motion })).toEqual(tokens);
      }
      // 高コントラストの色も、指定があるときと、OS の設定で切り替わるときの両方で残る
      const more = resolve(single, { 'data-mode': mode, 'data-motion': 'none', 'data-contrast': 'more' });
      expect(more).toEqual(resolve(full, { 'data-theme': preset, 'data-mode': mode, 'data-motion': 'none', 'data-contrast': 'more' }));
      for (const setting of ['more', 'auto']) {
        expect(read(single, 'theme/tokens.css').split(`[data-contrast='${setting}']`).length - 1, setting).toBe(2);
      }
    }
    const css = read(single, 'theme/tokens.css');
    const themes = new Set([...css.matchAll(/\[data-theme='(\w+)'\](?!:not)/g)].map((match) => match[1]));
    expect([...themes]).toEqual([preset]);
    expect(css.length).toBeLessThan(read(full, 'theme/tokens.css').length / 2);
  });

  it('--single-preset は、固定の注意と、使わなくなったファイルを知らせる', () => {
    const app = createApp();
    const flags = ['--with-sound', '--with-icons', '--single-preset'];
    const first = letforge(app, 'add', 'alert', '--preset', 'classic', ...flags).output;
    expect(first).toContain('classic に固定しています');
    expect(first).not.toContain('使わないファイル');

    const changed = letforge(app, 'add', 'alert', '--preset', 'brutal').output;
    expect(changed).toContain("initial も { preset: 'brutal' }");
    const unused = ['components/icon-sets/organic.tsx', 'icons/sets/organic.tsx', 'sound-engine/themes/mechanical.ts'];
    for (const name of unused) {
      expect(changed).toContain(`  src/letforge/${name}`);
      expect(existsSync(at(app, name)), name).toBe(true);
      rmSync(at(app, name));
    }
    // 消したあとは知らせず、書き戻しもしない
    expect(letforge(app, 'add', 'alert').output).not.toContain('使わないファイル');
    for (const name of unused) expect(existsSync(at(app, name)), name).toBe(false);

    // README に書いた、切り替えられる構成への戻し方
    writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...config(app), singlePreset: false }));
    expect(letforge(app, 'add', 'alert').output).not.toContain('固定しています');
    expect(readdirSync(at(app, 'sound-engine/themes'))).toHaveLength(11);
  });

  it('あとから足しても、先に入れた部品と配線は残る', () => {
    const app = createApp();
    letforge(app, 'add', 'button', '--with-sound');
    letforge(app, 'add', 'badge', 'button');
    letforge(app, 'add', 'alert', '--with-icons');
    const index = read(app, 'index.ts');
    expect(index).toContain("'./kit/react/Button'");
    expect(index).toContain("'./components/Badge'");
    expect(index).toContain("'./kit/react/Alert'");
    expect(read(app, 'kit/core/engine.ts')).toContain('../../sound-engine/index');
  });

  it('編集したファイルは残し、--force のときだけ上書きする', () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    const original = read(app, 'components/Button.tsx');
    writeFileSync(at(app, 'components/Button.tsx'), `${original}// 自分の変更\n`);
    const kept = letforge(app, 'add', 'button', 'badge');
    expect(kept.code).toBe(1);
    expect(kept.output).toContain('編集済みのため残しました: src/letforge/components/Button.tsx');
    expect(read(app, 'components/Button.tsx')).toContain('自分の変更');
    expect(existsSync(at(app, 'components/Badge.tsx'))).toBe(true);
    expect(letforge(app, 'add', 'button', '--force').code).toBe(0);
    expect(read(app, 'components/Button.tsx')).toBe(original);
  });

  it('記録にない既存のファイルも上書きしない', () => {
    const app = createApp();
    letforge(app, 'init');
    rmSync(join(app, 'letforge.json'));
    writeFileSync(at(app, 'theme/tokens.css'), '/* 自作 */');
    expect(letforge(app, 'add', 'button').code).toBe(1);
    expect(read(app, 'theme/tokens.css')).toBe('/* 自作 */');
  });

  it('--dry-run は何も書き込まない', () => {
    const app = createApp();
    const { code, output } = letforge(app, 'add', 'button', '--dry-run');
    expect(code).toBe(0);
    expect(output).toContain('追加 src/letforge/components/Button.tsx');
    expect(existsSync(join(app, 'src'))).toBe(false);
    expect(existsSync(join(app, 'letforge.json'))).toBe(false);
  });

  it('Web Components は、React 版の名前でも tl- 付きの名前でも指定できる', () => {
    const app = createApp();
    expect(letforge(app, 'add', 'text-input', 'tl-switch', 'progress', '--format', 'wc').code).toBe(0);
    for (const name of ['tl-input', 'tl-switch', 'tl-progress']) {
      expect(existsSync(at(app, `web-components/${name}.ts`)), name).toBe(true);
    }
    expect(existsSync(at(app, 'components'))).toBe(false);
  });

  it.each([
    ['未知の部品', ['add', 'buton'], '部品が見つかりません: buton'],
    ['プロトタイプの名前', ['add', 'constructor'], '部品が見つかりません'],
    ['未知のアイコン', ['add', 'button', '--icons', 'nope'], 'アイコンが見つかりません: nope'],
    ['未知のアニメーション', ['add', '--animations', 'nope'], 'アニメーションが見つかりません: nope'],
    ['未知の形式', ['add', 'button', '--format', 'vue'], '--format は'],
    ['未知の指定', ['add', 'button', '--with-music'], '--with-music'],
    ['部品なし', ['add'], '部品を指定してください'],
    ['未知のコマンド', ['delete'], 'コマンドが見つかりません'],
  ])('%sは、理由を示して何も書かない', (_, args, message) => {
    const app = createApp();
    const { code, output } = letforge(app, ...args);
    expect(code).toBe(2);
    expect(output).toContain(message);
    expect(existsSync(join(app, 'letforge.json'))).toBe(false);
  });

  it('形式の混在と、壊れた letforge.json を断る', () => {
    const app = createApp();
    letforge(app, 'init');
    expect(letforge(app, 'add', 'button', '--format', 'wc').code).toBe(2);
    const valid = config(app);
    for (const patch of [{ dir: '../..' }, { icons: ['nope'] }, { animations: ['nope'] }, { animations: 'x' }, { components: { nope: {} } }, null]) {
      const broken = patch ? JSON.stringify({ ...valid, ...patch }) : '{';
      writeFileSync(join(app, 'letforge.json'), broken);
      expect(letforge(app, 'add', 'button').code, broken).toBe(2);
    }
  });
});

describe('ひな形', () => {
  it('使う部品と一緒に、書き出し先の隣へ置く', () => {
    const app = createApp();
    const { code, output } = letforge(app, 'add', '--templates', 'login', '--with-sound');
    expect(code).toBe(0);
    expect(output).toContain("import { LoginScreen } from './screens/LoginScreen';");
    const screen = readFileSync(join(app, 'src/screens/LoginScreen.tsx'), 'utf8');
    expect(screen).toContain("from '../letforge'");
    expect(existsSync(join(app, 'src/screens/ListScreen.tsx'))).toBe(false);
    expect(Object.keys(config(app).components)).toContain('text-input');
    expect(JSON.stringify(config(app))).not.toContain('Screen');
  });

  it('置いた後は利用者のファイルとして扱い、--force がなければ上書きしない', () => {
    const app = createApp();
    letforge(app, 'add', '--templates', 'login');
    const screen = join(app, 'src/screens/LoginScreen.tsx');
    const shared = join(app, 'src/screens/useLoad.ts');
    writeFileSync(screen, '// 自分の画面\n');
    writeFileSync(shared, '// 自分の処理\n');
    // ほかの部品を足しても、画面には触れない
    expect(letforge(app, 'add', 'badge').code).toBe(0);
    expect(letforge(app, 'add', '--templates', 'list').code).toBe(0);
    const again = letforge(app, 'add', '--templates', 'login');
    expect([again.code, readFileSync(screen, 'utf8')]).toEqual([1, '// 自分の画面\n']);
    expect(again.output).toContain('既にあるため残しました: src/screens/LoginScreen.tsx');
    expect(letforge(app, 'add', '--templates', 'login', '--force').code).toBe(0);
    expect(readFileSync(screen, 'utf8')).toContain('LoginScreen');
    expect(readFileSync(shared, 'utf8')).toBe('// 自分の処理\n');
  });

  it('--dry-run、Web Components、名前の誤り', () => {
    const app = createApp();
    expect(letforge(app, 'add', '--templates', 'login', '--dry-run').output).toContain('src/screens/LoginScreen.tsx');
    expect(existsSync(join(app, 'src'))).toBe(false);
    expect(letforge(app, 'add', '--templates', 'logn').output).toContain('使える名前: login, list');
    const wc = letforge(app, 'add', '--templates', 'login', '--format', 'wc');
    expect([wc.code, existsSync(join(app, 'src'))]).toEqual([2, false]);
    expect(wc.output).toContain('React 版だけ');
  });
});

describe('list', () => {
  const list = (...args: string[]) => {
    const lines: string[] = [];
    const code = run(['list', ...args], { log: (text) => lines.push(text), warn: (text) => lines.push(text) });
    return { code, output: lines.join('\n') };
  };

  it('部品・アイコン・効果音を表示する', () => {
    const { output } = list();
    for (const text of ['部品（66）', 'アイコン（298）', '効果音（86）', 'アニメーション（22）', '動きのプリセット（45）', 'data-table', 'check-circle', 'toggleOn']) {
      expect(output).toContain(text);
    }
    expect(JSON.parse(list('sounds', '--json').output)).toHaveLength(86);
    expect(list('themes').code).toBe(2);
  });

  it('--wc で Web Components のタグ・型名・props・イベント・スロット・CSS 変数を表示する', () => {
    const { code, output } = list('components', '--wc');
    expect(code).toBe(0);
    expect(output).toContain('WC: <tl-slider> (TlSlider)');
    expect(output).toContain('thumbOnlyTouch');
    expect(output).toContain('tl-input');
    expect(output).toContain('CSS 変数: --tl-');
    const json = JSON.parse(list('components', '--json').output) as Array<{ name: string; wc?: { tag: string; className: string; props: string[]; events: string[]; slots: string[]; cssVars: string[] } }>;
    const alert = json.find((item) => item.name === 'alert');
    expect(alert?.wc?.tag).toBe('tl-alert');
    expect(alert?.wc?.className).toBe('TlAlert');
    expect(alert?.wc?.slots).toEqual(['default', 'action', 'icon']);
    expect(alert?.wc?.events.some((event) => event.startsWith('tl-close'))).toBe(true);
    // 1 行に複数並べた props も、すべて拾う
    const propsOf = (name: string) => json.find((item) => item.name === name)?.wc?.props;
    expect(propsOf('avatar')).toEqual(['name', 'src', 'variant', 'size', 'status']);
    expect(propsOf('select')).toEqual([
      'value', 'label', 'description', 'error', 'placeholder', 'name', 'variant', 'size', 'disabled', 'loading', 'required',
    ]);
  });

  it('目録の部品とアイコンが、すべて原本に存在する', () => {
    const sources = readSources();
    const { components, icons } = describeCatalog(sources);
    const known = new Set(icons.map(({ name }) => name));
    const originals = [...sources.keys()].filter((path) => /^trellislet\/src\/components\/\w+\.tsx$/.test(path));
    expect(components).toHaveLength(originals.length - 2); // Field は部品の内部、IconSetProvider は kit が使う
    for (const { name, formats, icons: related } of components) {
      expect(formats, name).toEqual(['react-modules', 'react-layer', 'wc']);
      expect(related.filter((icon) => !known.has(icon)), name).toEqual([]);
    }
  });
});

describe('コマンドビルダー', () => {
  it('組み立てたコマンドを解釈すると、元の指定に戻る', () => {
    for (const format of FORMATS) {
      for (const [sound, icons] of [[false, false], [true, false], [false, true], [true, true]] as const) {
        const options = { components: ['button', 'text-input'], format, sound, icons, extraIcons: icons ? ['bell'] : [], animations: sound ? ['loader-ring'] : [], motion: icons, inspector: sound, templates: icons ? ['list', 'form'] : [] };
        const command = buildAddCommand('letforge', options);
        const { values, request, templates } = parseAdd(command.split(' ').slice(2));
        expect(values.format).toBe(format);
        const { format: _, ...expected } = options;
        expect({ ...request, templates }).toEqual(expected);
      }
    }
  });
});

describe('配布', () => {
  const root = join(import.meta.dirname, '..');
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

  it('実行時の依存がない', () => {
    expect(pkg).not.toHaveProperty('dependencies');
    // plan.ts と package.ts には、書き出すコードのひな型としての import が、文字列で入っている
    for (const name of readdirSync(join(root, 'src'))) {
      const code = readFileSync(join(root, 'src', name), 'utf8');
      const external = [...code.matchAll(/^import .*from '([^.][^']*)';$/gm)].map((match) => match[1]!);
      expect(external.filter((specifier) => !/^(node:|glyphlet\/react\/switchable$|letforge\/)/.test(specifier)), name).toEqual([]);
    }
  });

  it('README の URL が、現在のバージョンと合っている', () => {
    for (const path of ['README.md', 'NPM.md', '../../README.md', '../../docs/package.md'].map((name) => join(root, name))) {
      const versions = [...readFileSync(path, 'utf8').matchAll(/letforge-([\d.]+)\.tgz/g)].map((match) => match[1]);
      expect(new Set(versions), path).toEqual(new Set([pkg.version]));
    }
  });
});
