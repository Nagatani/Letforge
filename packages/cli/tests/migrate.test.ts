/** コピーで使っているプロジェクトを、パッケージに切り替える。 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { describe, expect, it } from 'vitest';
import { createPackageApp, letforge, typecheck, write } from './helpers.ts';

const read = (app: string, path: string) => readFileSync(join(app, path), 'utf8');
const bundle = (app: string, entry: string) => build({ root: app, configFile: false, logLevel: 'error', build: { write: false, rollupOptions: { input: join(app, entry) } } });

describe('migrate', () => {
  const REACT = `import './letforge/theme/tokens.css';
import { animate, Button, Card, Icon, LetforgeProvider, LoaderRingAnimation, Presence, TrashIcon, useLetforge } from './letforge';
function Body() {
  const { setPreset } = useLetforge();
  return <Card title="a"><Button onClick={(event) => { setPreset('wa'); animate(event.currentTarget, 'pop-in'); }}><Icon of={TrashIcon} /></Button><Presence show><LoaderRingAnimation /></Presence></Card>;
}
export const App = () => <LetforgeProvider><Body /></LetforgeProvider>;
void import('./letforge/guidelines/inspector').then(({ startInspector }) => startInspector());
`;
  const ELEMENTS = `import './letforge/theme/tokens.css';
import { animateWithSound, letforge } from './letforge';
letforge.setPreset('brutal');
animateWithSound(document.body, 'pop-in');
`;
  const FLAGS = ['--with-sound', '--with-icons', '--with-motion', '--with-inspector', '--animations', 'loader-ring', '--preset', 'soft'];
  const copied = (format: string, code: string, flags = FLAGS) => {
    const app = createPackageApp({ 'package.json': '{ "type": "module" }', 'src/main.tsx': code });
    expect(letforge(app, 'add', '--all', '--format', format, '--icons', 'trash', ...flags).code).toBe(0);
    write(app, { 'package.json': '{ "type": "module", "dependencies": { "letforge": "*" } }' });
    return app;
  };

  it.each([['react-modules', REACT], ['react-layer', REACT], ['wc', ELEMENTS]])('%s：利用者のコードを変えずに切り替わる', async (format, code) => {
    const app = copied(format, code);
    expect(letforge(app, 'migrate', '--dry-run').code).toBe(0);
    expect(JSON.parse(read(app, 'letforge.json'))).toHaveProperty('format');
    expect(letforge(app, 'migrate').code).toBe(0);
    expect(read(app, 'src/main.tsx')).toBe(code);
    expect(JSON.parse(read(app, 'letforge.json'))).toEqual({ preset: 'soft' });
    expect(readdirSync(join(app, 'src/letforge'), { recursive: true }).length).toBeLessThan(9);
    expect(await typecheck(app)).toBe('');
    await bundle(app, 'src/main.tsx');
    expect(letforge(app, 'migrate')).toMatchObject({ code: 0, output: expect.stringContaining('すでに') });
  });

  it('編集した部品は、変更を残して自分のファイルにする', async () => {
    const app = copied('react-modules', REACT);
    for (const path of ['components/Card.tsx', 'kit/react/Button.tsx', 'kit/react/Toast.tsx']) {
      const file = join(app, 'src/letforge', path);
      writeFileSync(file, `${readFileSync(file, 'utf8')}\nexport const marker${path.replace(/\W/g, '')} = '${path}';\n`);
    }
    const { code, output } = letforge(app, 'migrate');
    expect(code).toBe(0);
    for (const name of ['Button', 'Card', 'Toast']) expect(output).toContain(`src/letforge/${name}.tsx`);
    expect(read(app, 'src/letforge/Card.tsx')).toContain('components/Card.tsx');
    expect(read(app, 'src/letforge/index.ts')).toMatch(/export \{ Card, marker\w+ \} from '\.\/Card'/);
    expect(await typecheck(app)).toBe('');
    await bundle(app, 'src/main.tsx');
  });

  it('引き継げない変更があれば止まり、--force で進む', () => {
    const app = copied('react-modules', REACT);
    const tokens = join(app, 'src/letforge/theme/tokens.css');
    writeFileSync(tokens, `${readFileSync(tokens, 'utf8')}\n:root { --tl-accent: #123456; }\n`);
    expect(letforge(app, 'migrate')).toMatchObject({ code: 1, output: expect.stringContaining('theme/tokens.css') });
    expect(readFileSync(tokens, 'utf8')).toContain('#123456');
    expect(existsSync(join(app, 'src/letforge/components/Card.tsx'))).toBe(true);
    expect(letforge(app, 'migrate', '--force').code).toBe(0);
  });

  it('奥のファイルを直接読み込んでいる場所と、古い版を知らせる', () => {
    const app = copied('react-modules', `${REACT}export { Badge } from './letforge/components/Badge';\n`);
    const config = JSON.parse(read(app, 'letforge.json'));
    write(app, { 'letforge.json': JSON.stringify({ ...config, version: '0.19.0' }) });
    expect(letforge(app, 'migrate')).toMatchObject({ code: 2, output: expect.stringContaining('letforge update') });
    write(app, { 'letforge.json': JSON.stringify(config) });
    expect(letforge(app, 'migrate')).toMatchObject({ code: 1, output: expect.stringContaining('./letforge/components/Badge') });
  });

  it('自分で置いたファイルは消さない', () => {
    const app = copied('react-modules', REACT);
    write(app, { 'src/letforge/components/Mine.tsx': 'export const mine = 1;\n' });
    expect(letforge(app, 'migrate').code).toBe(0);
    expect(read(app, 'src/letforge/components/Mine.tsx')).toBe('export const mine = 1;\n');
  });
});
