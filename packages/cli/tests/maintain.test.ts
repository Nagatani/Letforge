/** 入れた後の手入れ（更新・取り外し・状態）と、つまずきを防ぐ案内。 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isNewer, VERSION } from '../src/version.ts';
import { createApp, letforge } from './helpers.ts';

const at = (app: string, path: string) => join(app, 'src/letforge', path);
const read = (app: string, path: string) => readFileSync(at(app, path), 'utf8');
const config = (app: string) => JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8'));
const patch = (app: string, value: object) => writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...config(app), ...value }));
const edit = (app: string, path: string) => writeFileSync(at(app, path), `${read(app, path)}\n/* 自分の変更 */\n`);

describe('版', () => {
  it('--version が package.json と合っていて、letforge.json に残る', () => {
    const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '../package.json'), 'utf8'));
    expect(VERSION).toBe(pkg.version);
    const app = createApp();
    expect(letforge(app, '--version')).toEqual({ code: 0, output: VERSION });
    letforge(app, 'init');
    expect(config(app).version).toBe(VERSION);
  });

  it('桁ごとに数として比べる', () => {
    expect([isNewer('0.10.0', '0.9.9'), isNewer('0.9.9', '0.10.0'), isNewer('1.0.0', '1.0.0'), isNewer('1.0.1', '1.0.0')]).toEqual([true, false, false, true]);
  });

  it('新しい版で作られたプロジェクトを、古い CLI で書き戻さない', () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    patch(app, { version: '99.0.0' });
    for (const args of [['add', 'card'], ['init'], ['update'], ['remove', 'button']]) {
      const { code, output } = letforge(app, ...args);
      expect([code, output.includes('99.0.0 で作られています')], args.join(' ')).toEqual([2, true]);
    }
    expect(existsSync(at(app, 'components/Card.tsx'))).toBe(false);
    // 読むだけのものは止めない
    writeFileSync(join(app, 'src/a.css'), '.a { color: var(--tl-text); }');
    const checked = letforge(app, 'check');
    expect([checked.code, checked.output.includes('より古い版です')]).toEqual([0, true]);
    expect(letforge(app, 'status').code).toBe(0);
    expect(letforge(app, 'add', 'card', '--allow-older').code).toBe(0);
    patch(app, { version: '99.0.0', components: { hologram: { wired: false } } });
    expect(letforge(app, 'add', 'card').output).toContain('新しい版（99.0.0）で作られています');
  });
});

describe('update', () => {
  it('導入済みのものだけを新しくし、編集したものは --force まで残す', () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'card');
    // 以前の版が書き出したファイルに見せかける
    const old = createApp();
    letforge(old, 'init');
    writeFileSync(at(app, 'components/Card.tsx'), read(old, 'theme/base.css'));
    const { version: _, ...before } = config(app);
    writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...before, files: { ...before.files, 'components/Card.tsx': config(old).files['theme/base.css'] } }));
    edit(app, 'components/Button.module.css');
    writeFileSync(join(app, 'AGENTS.md'), '<!-- letforge:begin -->\n<!-- letforge:end -->\n');

    const first = letforge(app, 'update');
    // 編集したファイルがあっても、新しい版で中身が変わっていなければ、することはない
    expect(first.code).toBe(0);
    expect(first.output).not.toContain('編集済みのため');
    expect(first.output).toContain(`0.18.0 以前 → ${VERSION}`);
    expect(first.output).toContain('letforge guide --write AGENTS.md');
    expect(read(app, 'components/Card.tsx')).toContain('export function Card');
    expect(read(app, 'components/Button.module.css')).toContain('自分の変更');
    expect(letforge(app, 'update', '--force').code).toBe(0);
    expect(read(app, 'components/Button.module.css')).not.toContain('自分の変更');
    expect(letforge(createApp(), 'update').code).toBe(2);
    expect(letforge(app, 'update', 'button').code).toBe(2);
  });
});

describe('--force', () => {
  it('add では、名指しした部品だけを上書きする', () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'card');
    for (const path of ['components/Button.tsx', 'components/Card.module.css', 'theme/tokens.css']) edit(app, path);
    const { code, output } = letforge(app, 'add', 'button', '--force');
    expect(code).toBe(1);
    expect(output).toContain('letforge update --force');
    expect(read(app, 'components/Button.tsx')).not.toContain('自分の変更');
    expect(read(app, 'components/Card.module.css')).toContain('自分の変更');
    expect(read(app, 'theme/tokens.css')).toContain('自分の変更');
  });
});

describe('remove', () => {
  it('部品と、それだけが使うファイルを消し、ほかで使うものと編集したものは残す', () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'card', 'modal', 'badge', '--with-sound');
    writeFileSync(join(app, 'src/App.tsx'), "import { Card } from './letforge';\nexport const App = () => <Card>x</Card>;\n");
    const dry = letforge(app, 'remove', 'card', '--dry-run');
    expect([dry.code, dry.output.includes('削除 src/letforge/components/Card.tsx'), existsSync(at(app, 'components/Card.tsx'))]).toEqual([0, true, true]);
    expect(Object.keys(config(app).components)).toContain('card');

    edit(app, 'components/Badge.module.css');
    const { code, output } = letforge(app, 'remove', 'card', 'button', 'badge');
    expect(code).toBe(1);
    expect(existsSync(at(app, 'components/Card.tsx'))).toBe(false);
    expect(existsSync(at(app, 'components/Badge.tsx'))).toBe(false);
    expect(existsSync(at(app, 'components/Badge.module.css'))).toBe(true);
    expect(existsSync(at(app, 'components/Button.tsx'))).toBe(true); // Modal が使う
    expect(output).toContain('ファイルは残ります: button');
    expect(output).toContain('src/App.tsx（Card）');
    expect(read(app, 'index.ts')).not.toMatch(/Card|Button|Badge/);
    expect(Object.keys(config(app).components)).toEqual(['modal']);
    // 次に足しても戻ってこない
    letforge(app, 'add', 'kbd');
    expect(existsSync(at(app, 'components/Card.tsx'))).toBe(false);
  });

  it.each(['react-modules', 'wc'])('%s：入れて外すと、入れる前と同じ状態に戻る', (format) => {
    const app = createApp();
    letforge(app, 'add', 'button', '--format', format);
    const before = config(app);
    letforge(app, 'add', 'card', '--icons', 'bell', '--animations', 'typing', '--with-motion', '--with-inspector');
    expect(letforge(app, 'remove', 'card', '--icons', 'bell', '--animations', 'typing', '--motion', '--inspector').code).toBe(0);
    const after = config(app);
    expect(existsSync(at(app, 'motion'))).toBe(false);
    expect(existsSync(at(app, 'guidelines'))).toBe(false);
    expect(after.components).toEqual(before.components);
    expect([after.icons, after.animations, after.motion, after.inspector]).toEqual([[], [], false, false]);
    expect(letforge(app, 'status').output).not.toContain('見つからない');
  });

  it('効果音を外すと、エンジンが消えて部品は残る', () => {
    const app = createApp();
    letforge(app, 'add', 'button', '--with-sound');
    expect(letforge(app, 'remove', '--sound').code).toBe(0);
    expect(existsSync(at(app, 'sound-engine'))).toBe(false);
    expect(read(app, 'index.ts')).toContain('Button');
  });

  it('入っていないものや、指定なしは断る', () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    for (const args of [[], ['card'], ['nope'], ['--icons', 'bell']]) expect(letforge(app, 'remove', ...args).code, args.join(' ')).toBe(2);
  });
});

describe('status', () => {
  it('編集したファイル・なくなったファイル・無音の部品を示す', () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    letforge(app, 'add', 'switch', '--with-sound');
    edit(app, 'components/Button.tsx');
    rmSync(at(app, 'theme/base.css'));
    const { output } = letforge(app, 'status');
    expect(output).toContain('付いていない部品: button');
    expect(output).toMatch(/編集したファイル（1）\n {2}src\/letforge\/components\/Button\.tsx/);
    expect(output).toMatch(/見つからないファイル.*\n {2}src\/letforge\/theme\/base\.css/);
    expect(JSON.parse(letforge(app, 'status', '--json').output)).toMatchObject({ cli: VERSION, edited: ['components/Button.tsx'], missing: ['theme/base.css'] });
  });
});

describe('案内', () => {
  it('音が付いていない部品を知らせる', () => {
    const app = createApp();
    expect(letforge(app, 'add', 'button').output).not.toContain('効果音が付いていない');
    expect(letforge(app, 'add', 'modal', '--with-sound').output).toContain('letforge add button --with-sound');
    expect(letforge(app, 'add', 'switch').output).toContain('効果音が付いていない部品: switch\n');
    // 音のない部品や、Web Components では知らせない
    expect(letforge(app, 'add', 'card').output).not.toContain('効果音が付いていない');
    const wc = createApp();
    letforge(wc, 'add', 'modal', '--with-sound', '--format', 'wc');
    expect(letforge(wc, 'add', 'switch').output).not.toContain('効果音が付いていない');
  });

  it('index.ts を編集していて部品が読み込めないことを知らせる', () => {
    const app = createApp();
    letforge(app, 'init');
    edit(app, 'index.ts');
    expect(letforge(app, 'add', 'card').output).toContain("export * from './components/Card';");
    rmSync(at(app, 'index.ts'));
    expect(letforge(app, 'update').code).toBe(0);
    expect(read(app, 'index.ts')).toContain('Card');
  });

  it('整形ツールを使っていれば、対象から外すよう知らせる', () => {
    const app = createApp();
    writeFileSync(join(app, 'package.json'), '{"devDependencies":{"prettier":"^3.0.0"}}');
    expect(letforge(app, 'add', 'button').output).toContain('.prettierignore');
    for (const path of Object.keys(config(app).files)) writeFileSync(at(app, path), `${read(app, path)}\n`);
    expect(letforge(app, 'add', 'card').output).toContain('整形がかかった可能性');
    const ignored = createApp();
    writeFileSync(join(ignored, 'package.json'), '{"devDependencies":{"prettier":"^3.0.0"}}');
    writeFileSync(join(ignored, '.prettierignore'), 'dist\nsrc/letforge/\n');
    expect(letforge(ignored, 'add', 'button').output).not.toContain('.prettierignore');
    expect(letforge(createApp(), 'add', 'button').output).not.toContain('整形');
  });

  it('letforge.json だけがなくなっていることを知らせる', () => {
    const app = createApp();
    expect(letforge(app, 'add', 'button').output).not.toContain('以前の Letforge のファイル');
    rmSync(join(app, 'letforge.json'));
    expect(letforge(app, 'add', 'card').output).toContain('以前の Letforge のファイル');
  });

  it('打ち間違いに、近い名前を示す', () => {
    const app = createApp();
    expect(letforge(app, 'add', 'buton').output).toContain('もしかして: button');
    expect(letforge(app, 'add', '--icons', 'trsh').output).toContain('もしかして: trash');
    expect(letforge(app, 'updat').output).toContain('もしかして: update');
    expect(letforge(app, 'add', 'zzzzzz').output).not.toContain('もしかして');
    expect(letforge(app, 'add', 'button', '--icons', 'trash,', 'bell').output).toContain('カンマの前後に空白を入れず');
  });

  it('Next.js では use client を付け、ほかでは付けない', () => {
    const next = createApp();
    writeFileSync(join(next, 'package.json'), '{"dependencies":{"next":"^16.0.0"}}');
    letforge(next, 'add', 'button', '--with-sound', '--with-icons', '--templates', 'login');
    for (const path of ['components/Button.tsx', 'kit/react/Button.tsx', 'kit/react/context.ts', 'icons/switchable.tsx', '../screens/LoginScreen.tsx', '../screens/useLoad.ts']) {
      expect(read(next, path).startsWith("'use client';\n"), path).toBe(true);
    }
    expect(read(next, 'index.ts')).not.toContain('use client');
    expect(read(next, 'kit/core/presets.ts')).not.toContain('use client');
    const vite = createApp();
    letforge(vite, 'add', 'button');
    expect(read(vite, 'components/Button.tsx')).not.toContain('use client');
    expect(letforge(vite, 'update', '--use-client').code).toBe(0);
    letforge(vite, 'add', 'card');
    expect(read(vite, 'components/Card.tsx')).toContain('use client');
  });

  it('--storage-key は、使える文字を絞る', () => {
    const app = createApp();
    expect(letforge(app, 'init', '--storage-key', "x' }); alert(1); ({ a: 'b").code).toBe(2);
    expect(letforge(app, 'init', '--storage-key', 'app:theme').output).toContain('storageKey="app:theme"');
    patch(app, { storageKey: "a'b" });
    expect(letforge(app, 'update').code).toBe(2);
  });

  it('調べるファイルがなければ、check は合格にしない', () => {
    expect(letforge(createApp(), 'check').code).toBe(2);
  });

  it('下のフォルダで実行すると、上のプロジェクトを示して止まる', () => {
    const app = createApp();
    letforge(app, 'init');
    const nested = join(app, 'src/pages');
    mkdirSync(nested, { recursive: true });
    const bin = join(import.meta.dirname, '../src/bin.ts');
    const { status, stderr } = spawnSync(process.execPath, [bin, 'add', 'button'], { cwd: nested, encoding: 'utf8' });
    expect([status, stderr.includes(app), existsSync(join(nested, 'letforge.json'))]).toEqual([2, true, false]);
    execFileSync(process.execPath, [bin, 'add', 'button', '--cwd', '.'], { cwd: nested, stdio: 'ignore' });
    expect(existsSync(join(nested, 'letforge.json'))).toBe(true);
  });
});
