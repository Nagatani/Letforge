// @vitest-environment jsdom
/** 書き出したファイルが、別案件の中で実際に動くことを確かめる。 */
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { build } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FORMATS, type Format } from '../src/names.ts';
import { createApp, letforge } from './helpers.ts';

const exec = promisify(execFile);
const FLAGS = [[], ['--with-sound'], ['--with-icons', '--with-motion'], ['--with-sound', '--with-icons', '--with-motion', '--with-inspector', '--animations', 'loader-ring,progress-ring']];
const TSC = join(import.meta.dirname, '../node_modules/typescript/bin/tsc');

// Vite のひな型相当に、厳しめの指定と、少し古い lib を加えたもの
const TSCONFIG = {
  compilerOptions: {
    target: 'ES2022',
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    module: 'ESNext',
    moduleResolution: 'bundler',
    jsx: 'react-jsx',
    types: ['vite/client'],
    strict: true,
    noUnusedLocals: true,
    noUnusedParameters: true,
    noFallthroughCasesInSwitch: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    noImplicitReturns: true,
    noImplicitOverride: true,
    verbatimModuleSyntax: true,
    erasableSyntaxOnly: true,
    skipLibCheck: true,
    noEmit: true,
  },
  include: ['src'],
};

async function check(app: string): Promise<{ code: number; output: string }> {
  try {
    const { stdout, stderr } = await exec(process.execPath, [TSC, '-p', app], { cwd: app });
    return { code: 0, output: stdout + stderr };
  } catch (error) {
    const { code, stdout, stderr } = error as { code: number; stdout: string; stderr: string };
    return { code, output: stdout + stderr };
  }
}

describe('型検査', () => {
  const cases = FORMATS.flatMap((format) => FLAGS.map((flags) => ({ format, flags })));
  it.each(cases)('$format $flags の全部品が通る', async ({ format, flags }) => {
    const app = createApp();
    const templates = format === 'wc' ? [] : ['--templates', 'login,list,detail,form,settings,dashboard'];
    expect(letforge(app, 'add', '--all', '--format', format, ...flags, ...templates).code).toBe(0);
    writeFileSync(join(app, 'tsconfig.json'), JSON.stringify(TSCONFIG));
    expect(await check(app)).toEqual({ code: 0, output: '' });
  });

  it('--single-preset（wc/react-modules × soft/brutal）も型検査が通る', async () => {
    for (const [format, preset] of [['wc', 'soft'], ['wc', 'brutal'], ['react-modules', 'soft'], ['react-modules', 'brutal']] as const) {
      const app = createApp();
      expect(letforge(app, 'add', '--all', '--format', format, '--with-sound', '--with-icons', '--preset', preset, '--single-preset').code).toBe(0);
      writeFileSync(join(app, 'tsconfig.json'), JSON.stringify(TSCONFIG));
      expect(await check(app), `${format} ${preset}`).toEqual({ code: 0, output: '' });
    }
  });

  it('型の誤りがあれば検出できる', async () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    writeFileSync(join(app, 'tsconfig.json'), JSON.stringify(TSCONFIG));
    writeFileSync(join(app, 'src/use.tsx'), `import { Button } from './letforge';\nexport const x = <Button size="xl" />;\n`);
    const { code, output } = await check(app);
    expect(code).not.toBe(0);
    expect(output).toContain('src/use.tsx');
  });
});

/** 一時フォルダはこのパッケージの外にあるため、Vite の `/@fs/` を通して読み込む。 */
const load = (app: string, path = 'index.ts') =>
  import(/* @vite-ignore */ `/@fs/${join(app, 'src/letforge', path).replaceAll('\\', '/').replace(/^\//, '')}`);

/** コピーされたエンジンの `play` を記録に置き換え、鳴った音を返す関数を作る。 */
async function listen(app: string) {
  const { engine } = await load(app, 'kit/core/engine.ts');
  const play = vi.spyOn(engine, 'play').mockReturnValue(true);
  return async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return play.mock.calls.splice(0).map(([sound]) => sound);
  };
}

describe('動作', () => {
  afterEach(() => document.body.replaceChildren());

  it.each<Format>(['react-modules', 'react-layer'])('%s：描画・音・アイコン・テーマが連動する', async (format) => {
    const app = createApp();
    letforge(app, 'add', 'button', 'switch', 'alert', '--with-sound', '--with-icons', '--format', format);
    const { Alert, Button, LetforgeProvider, Switch, useLetforge } = await load(app);
    const heard = await listen(app);
    const { act, createElement: h } = await import('react');
    const { createRoot } = await import('react-dom/client');
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);

    let api!: { setPreset(name: string): void };
    const Capture = () => {
      api = useLetforge();
      return null;
    };
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    act(() =>
      root.render(
        h(LetforgeProvider, null, h(Capture), h(Button, null, '保存'), h(Switch, { label: '通知' }), h(Alert, null, '本文')),
      ),
    );
    act(() => document.querySelector('button')!.click());
    expect(await heard()).toEqual(['buttonPrimary']);
    act(() => document.querySelector<HTMLInputElement>('[role="switch"]')!.click());
    expect(await heard()).toEqual(['toggleOn']);

    const icon = () => document.querySelector('[role="status"] svg')!;
    expect(icon().getAttribute('stroke-width')).toBe('1.75');
    act(() => api.setPreset('soft'));
    expect(document.documentElement.dataset.theme).toBe('soft');
    expect(icon().querySelector('[data-layer="tone"]')).not.toBeNull();
    act(() => api.setPreset('cyber'));
    expect(icon().getAttribute('stroke-linejoin')).toBe('miter');
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  it('wc：サーバー側で読み込んでも、設定を持つだけで例外にならない', async () => {
    const app = createApp();
    letforge(app, 'add', 'button', '--with-sound', '--with-icons', '--format', 'wc', '--preset', 'soft', '--storage-key', 'theme');
    expect(readFileSync(join(app, 'src/letforge/index.ts'), 'utf8')).toContain("storageKey: 'theme'");
    const { startLetforge } = await load(app, 'kit/elements/index.ts');
    vi.stubGlobal('document', undefined);
    const controller = startLetforge({ initial: { preset: 'soft' } });
    controller.setPreset('wa');
    expect(controller.getSnapshot().theme.preset).toBe('wa');
    expect(() => controller.stop()).not.toThrow();
    vi.unstubAllGlobals();
  });

  it('wc：index を読み込むだけで連動する', async () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'alert', '--with-sound', '--with-icons', '--format', 'wc', '--preset', 'brutal');
    document.body.innerHTML = '<tl-button>保存</tl-button><tl-alert variant="danger">失敗</tl-alert>';
    const { letforge: controller } = await load(app);
    const heard = await listen(app);
    expect(document.documentElement.dataset.theme).toBe('brutal');
    document.querySelector('tl-button')!.shadowRoot!.querySelector('button')!.click();
    expect(await heard()).toEqual(['buttonPrimary']);
    const icon = document.querySelector('tl-alert > lf-icon')!;
    expect(icon.shadowRoot!.querySelector('svg')?.getAttribute('shape-rendering')).toBe('crispEdges');
    controller.setPreset('cyber');
    expect(icon.shadowRoot!.querySelector('svg')?.getAttribute('stroke-linejoin')).toBe('miter');
    controller.stop();
  });
});

describe('ビルド', () => {
  const bundle = async (app: string, entry: string) => {
    writeFileSync(join(app, 'src/main.ts'), entry);
    writeFileSync(join(app, 'index.html'), '<div id="app"></div><script type="module" src="/src/main.ts"></script>');
    const result = await build({ root: app, configFile: false, logLevel: 'error', build: { write: false, minify: false } });
    const { output } = Array.isArray(result) ? result[0]! : (result as Extract<typeof result, { output: unknown }>);
    return output.map((file) => (file.type === 'chunk' ? file.code : String(file.source))).join('\n');
  };

  it('Vite でビルドでき、使わないアイコンは含まれない', async () => {
    const app = createApp();
    letforge(app, 'add', 'button', '--with-sound', '--icons', 'trash,bell');
    const code = await bundle(
      app,
      `import './letforge/theme/tokens.css';
import { Button, TrashIcon } from './letforge';
console.log(Button, TrashIcon);`,
    );
    expect(code).toContain('--tl-accent');
    expect(code).toContain('TrashIcon');
    expect(code).not.toContain('BellIcon');
  });

  it('校正パネルは、公開用のビルドに含まれない', async () => {
    const app = createApp();
    const { output } = letforge(app, 'add', 'button', '--with-inspector');
    vi.stubEnv('NODE_ENV', 'production'); // Vitest の中では test になり、Vite が開発中とみなす
    const snippet = /if \(import\.meta\.env\.DEV\) \{[\s\S]*?\n {2}\}/.exec(output)![0];
    expect(await bundle(app, snippet)).not.toContain('letforge-inspector');
    expect(await bundle(app, "import { startInspector } from './letforge/guidelines/inspector';\nstartInspector();")).toContain('letforge-inspector');
    vi.unstubAllEnvs();
  });

  it('動きのプリセットとアニメーションを、React なしでも使える', async () => {
    const app = createApp();
    letforge(app, 'add', '--with-motion', '--animations', 'loader-ring', '--format', 'wc');
    const code = await bundle(app, `import { animate, renderAnimation } from './letforge';\ndocument.body.innerHTML = renderAnimation('loader-ring');\nanimate(document.body, 'fade-up');`);
    expect(code).toContain('gl-loader-ring');
    expect(code).toContain('fade-up');
    expect(code).not.toContain('react');
  });

  it.each(FORMATS)('%s：動きと音を両方入れると、拍の合う音が付く', async (format) => {
    const app = createApp();
    letforge(app, 'add', '--with-motion', '--format', format);
    expect(await load(app)).not.toHaveProperty('animateWithSound');
    const both = createApp();
    letforge(both, 'add', 'button', '--with-motion', '--with-sound', '--format', format);
    const index = await load(both);
    const heard = await listen(both);
    const el = document.body.appendChild(document.createElement('div'));
    if (format === 'wc') {
      index.animateWithSound(el, 'pop-in');
      expect(await heard()).toEqual(['popIn']);
      index.animateWithSound(el, 'spin');
      index.animate(el, 'pop-in');
      expect(await heard()).toEqual([]);
      index.letforge.stop();
      return;
    }
    const { act, createElement: h } = await import('react');
    const { createRoot } = await import('react-dom/client');
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const root = createRoot(el);
    act(() => root.render(h(index.LetforgeProvider, null, h(index.Motion, { preset: 'tada', sound: true }))));
    expect(await heard()).toEqual(['tada']);
    act(() => root.unmount());
    vi.unstubAllGlobals();
  });

  it('音を付けなければ、効果音エンジンは含まれない', async () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'switch', '--format', 'wc');
    const code = await bundle(app, `import './letforge/theme/tokens.css';\nimport './letforge';`);
    expect(code).toContain('tl-switch');
    expect(code).not.toContain('createOscillator');
  });

  it('--single-preset（soft）の wc ビルドで、他の音色テーマやアイコンセットを含めない', async () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'switch', 'alert', '--format', 'wc', '--with-sound', '--with-icons', '--preset', 'soft', '--single-preset');
    const code = await bundle(app, `import './letforge/theme/tokens.css';\nimport './letforge';`);
    expect(code).toContain('tl-switch');
    expect(code).toContain('createOscillator');
    expect(code).not.toContain('cyberpunkIcons');
    expect(code).not.toContain('retroIcons');
    expect(code).not.toContain('showaIcons');
  });
});
