/** letforge をパッケージとして使うプロジェクトでの、CLI の動き。 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { COMPONENT_NAMES, pascal } from '../src/names.ts';
import { createPackageApp, letforge, typecheck, write } from './helpers.ts';

const read = (app: string, path: string) => readFileSync(join(app, path), 'utf8');
const bundle = (app: string, entry: string) => build({ root: app, configFile: false, logLevel: 'error', build: { write: false, rollupOptions: { input: join(app, entry) } } });

describe('パッケージを使うプロジェクト', () => {
  it('コピーするコマンドは、何も書かずに代わりの方法を伝える', () => {
    const app = createPackageApp();
    expect(letforge(app, 'add', 'card')).toMatchObject({ code: 2, output: expect.stringContaining("import { Card } from 'letforge/react'") });
    expect(letforge(app, 'update')).toMatchObject({ code: 2, output: expect.stringContaining('npm update letforge') });
    expect(letforge(app, 'init')).toMatchObject({ code: 0, output: expect.stringContaining("import 'letforge/styles.css'") });
    expect(readdirSync(app).sort()).toEqual(['node_modules', 'package.json']);
  });

  it('devDependencies に入れただけなら、これまでどおりコピーできる', () => {
    const app = createPackageApp({ 'package.json': '{ "type": "module", "devDependencies": { "letforge": "*" } }' });
    expect(letforge(app, 'add', 'card').code).toBe(0);
    expect(existsSync(join(app, 'src/letforge/components/Card.tsx'))).toBe(true);
  });

  it('画面のひな形は、パッケージから読み込む形で置く', async () => {
    const app = createPackageApp();
    expect(letforge(app, 'add', '--templates', 'login,list,detail,form,settings,dashboard').code).toBe(0);
    expect(read(app, 'src/screens/ListScreen.tsx')).toContain("from 'letforge/react'");
    expect(existsSync(join(app, 'letforge.json'))).toBe(false);
    expect(await typecheck(app)).toBe('');
  });

  it('check は letforge.json がなくても、あれば設定に従って調べる', () => {
    const app = createPackageApp({ 'src/App.tsx': "import { IconButton } from 'letforge/react';\nexport const a = <IconButton><i /></IconButton>;\n" });
    expect(letforge(app, 'check')).toMatchObject({ code: 1, output: expect.stringContaining('icon-button-label') });
    write(app, { 'letforge.json': '{ "preset": "soft", "check": { "off": { "icon-button-label": "確認用" } } }' });
    expect(letforge(app, 'check').code).toBe(0);
    write(app, { 'letforge.json': '{ "preset": "nothing" }' });
    expect(letforge(app, 'check')).toMatchObject({ code: 2, output: expect.stringContaining('preset') });
  });

  it('guide は、読み込み先とコマンドをパッケージに合わせる', () => {
    const { code, output } = letforge(createPackageApp(), 'guide');
    expect(code).toBe(0);
    expect(output).toContain('`letforge/react`');
    expect(output).toContain('npx letforge check');
    expect(output).not.toContain('まだ入れていない');
  });
});

describe('eject', () => {
  it('すべての部品を取り出して、型検査とビルドが通る', async () => {
    const app = createPackageApp();
    expect(letforge(app, 'eject', ...COMPONENT_NAMES).code).toBe(0);
    write(app, { 'src/all.ts': COMPONENT_NAMES.map((name) => `export * from './letforge/${pascal(name)}';\n`).join('') });
    expect(await typecheck(app)).toBe('');
    await bundle(app, 'src/all.ts');
  });

  it('あるファイルは上書きせず、--force で上書きする', () => {
    const app = createPackageApp();
    expect(letforge(app, 'eject', 'button').output).toContain("import { Button } from './letforge/Button'");
    write(app, { 'src/letforge/ButtonBase.tsx': '// 自分の変更\n' });
    expect(letforge(app, 'eject', 'button')).toMatchObject({ code: 1, output: expect.stringContaining('ButtonBase.tsx') });
    expect(read(app, 'src/letforge/ButtonBase.tsx')).toBe('// 自分の変更\n');
    expect(letforge(app, 'eject', 'button', '--force').code).toBe(0);
    expect(read(app, 'src/letforge/ButtonBase.tsx')).toContain('export function Button');
  });

  it('コピーで使うプロジェクトでは止まる', () => {
    const app = createPackageApp({ 'package.json': '{}' });
    expect(letforge(app, 'eject', 'button').code).toBe(2);
  });
});
