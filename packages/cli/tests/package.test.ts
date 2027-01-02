/** npm に公開する tarball を、別プロジェクトに入れて使えることを確かめる。 */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { build, type Rollup } from 'vite';
import { describe, expect, inject, it } from 'vitest';
import { createPackageApp, typecheck } from './helpers.ts';

const exec = promisify(execFile);
const ENTRIES = ['react', 'elements', 'icons', 'animations', 'motion', 'sound', 'inspector'];

const APP = `import 'letforge/styles.css';
import 'letforge/base.css';
import { Button, DataTable, Icon, LetforgeProvider, ToastProvider, useLetforge, useToast, type DataTableColumn, type LetforgeProviderProps, type PresetName } from 'letforge/react';
import { TrashIcon } from 'letforge/icons';
import { LoaderRingAnimation } from 'letforge/animations';
import { animate, spring } from 'letforge/motion';
import { sounds } from 'letforge/sound';

interface Row { id: string; name: string }
const columns: DataTableColumn<Row>[] = [{ key: 'name', header: '名前' }];
const preset: PresetName = 'soft';

function Body() {
  const { toast } = useToast();
  const { setPreset } = useLetforge();
  return (
    <>
      <Button sound="trash" leadingIcon={<Icon of={TrashIcon} />} onClick={(event) => { animate(event.currentTarget, 'pop-in', { easing: spring({ bounce: 0.5 }) }); toast({ title: '削除しました' }); setPreset('wa'); }}>削除</Button>
      <DataTable caption="一覧" columns={columns} rows={[{ id: '1', name: '佐藤' }]} rowKey={(row) => row.id} />
      <LoaderRingAnimation size={18} />
    </>
  );
}

export const App = (props: Omit<LetforgeProviderProps, 'children'>) => (
  <LetforgeProvider initial={{ preset }} engine={sounds} {...props}><ToastProvider><Body /></ToastProvider></LetforgeProvider>
);
`;
const ELEMENTS = `import 'letforge/tokens.css';
import { createSoundMotion, renderAnimation, startLetforge, type TlSlider } from 'letforge/elements';
import { sounds } from 'letforge/sound';

export const letforge = startLetforge({ initial: { preset: 'soft' }, engine: sounds });
export const play = createSoundMotion(letforge);
export const value = (slider: TlSlider) => [slider.value, renderAnimation('loader-ring')];
`;

describe('型', () => {
  it.each([
    ['bundler', {}],
    ['NodeNext（ライブラリの型の中まで調べる）', { module: 'NodeNext', moduleResolution: 'NodeNext', skipLibCheck: false, types: [] }],
  ])('%s で通る', async (_, options) => {
    const app = createPackageApp({ 'src/App.tsx': APP, 'src/elements.ts': ELEMENTS });
    expect(await typecheck(app, options)).toBe('');
  });

  it('props の誤りを見つけられる', async () => {
    const app = createPackageApp({ 'src/use.tsx': "import { Button } from 'letforge/react';\nexport const x = <Button size=\"xl\" />;\n" });
    expect(await typecheck(app)).toContain('src/use.tsx');
  });
});

describe('Node.js で読み込む', () => {
  it('すべての入口を読み込め、サーバーで描画できる', async () => {
    const app = createPackageApp({
      'run.js': `import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
const names = {};
for (const entry of ${JSON.stringify(ENTRIES)}) names[entry] = Object.keys(await import('letforge/' + entry)).sort();
const { Alert, Button, LetforgeProvider } = await import('letforge/react');
const html = renderToString(h(LetforgeProvider, { initial: { preset: 'brutal' } }, h(Button, null, '保存'), h(Alert, { title: '注意' })));
console.log(JSON.stringify({ names, html }));
`,
    });
    const { stdout } = await exec(process.execPath, ['run.js'], { cwd: app, maxBuffer: 1e7 });
    const { names, html } = JSON.parse(stdout) as { names: Record<string, string[]>; html: string };
    expect(html).toContain('保存');
    // 名前が減ると、更新した人のコードが動かなくなる。減らすときは docs/package.md の「更新の約束」に従う
    await expect(ENTRIES.map((entry) => `# letforge/${entry}\n${names[entry]!.join('\n')}\n`).join('\n')).toMatchFileSnapshot('api.txt');
  });
});

describe('ビルド', () => {
  /** 利用者のビルドに残る JavaScript の大きさ（kB、圧縮前）。あとから読み込む分は含めない。 */
  async function size(code: string) {
    const app = createPackageApp({ 'entry.js': code });
    const result = (await build({ root: app, configFile: false, logLevel: 'error', build: { write: false, rollupOptions: { input: join(app, 'entry.js'), external: [/^react/] } } })) as Rollup.RollupOutput;
    const chunk = result.output.find((item) => item.type === 'chunk' && item.isEntry) as Rollup.OutputChunk;
    return chunk.code.length / 1000;
  }

  it('使った部品とアイコンだけが残る', async () => {
    const [button, icon, screen, elements] = await Promise.all([
      size("import { Button } from 'letforge/react'; globalThis.x = Button;"),
      size("import { TrashIcon } from 'letforge/icons'; globalThis.x = TrashIcon;"),
      size("import { Button, LetforgeProvider, Modal, ToastProvider, useToast } from 'letforge/react'; globalThis.x = [Button, LetforgeProvider, Modal, ToastProvider, useToast];"),
      size("import { startLetforge } from 'letforge/elements'; startLetforge();"),
    ]);
    expect(button).toBeLessThan(12);
    expect(icon).toBeLessThan(10);
    expect(screen).toBeLessThan(180);
    expect(elements).toBeLessThan(520);
  });

  it('CSS は 1 つにまとまり、JavaScript からは読み込まない', () => {
    const css = readFileSync(join(inject('packed'), 'dist/styles.css'), 'utf8');
    for (const name of ['--tl-accent:', '.tl-button', '.tl-card', '.tl-tree']) expect(css).toContain(name);
    expect(readFileSync(join(inject('packed'), 'dist/react-layer/Button.js'), 'utf8')).not.toContain('.css');
  });
});
