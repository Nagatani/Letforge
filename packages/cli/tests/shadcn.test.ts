import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPONENT_NAMES } from '../src/names.ts';
import { readSources } from '../src/registry.ts';
import { shadcnFiles } from '../src/shadcn.ts';
import { createApp, letforge, typecheck, write } from './helpers.ts';

const registry = shadcnFiles(readSources());
const filesOf = (name: string): Record<string, string> =>
  Object.fromEntries(JSON.parse(registry.get(`r/${name}.json`)!).files.map(({ target, content }: { target: string; content: string }) => [target, content]));

describe('shadcn の CLI 用の部品', () => {
  it('すべての部品があり、letforge add と同じ内容になる', () => {
    expect(JSON.parse(registry.get('r/registry.json')!).items.map(({ name }: { name: string }) => name)).toEqual(COMPONENT_NAMES);
    const app = createApp();
    letforge(app, 'add', '--all', '--use-client');
    for (const name of COMPONENT_NAMES) {
      for (const [target, content] of Object.entries(filesOf(name))) expect(readFileSync(join(app, target), 'utf8'), `${name} ${target}`).toBe(content);
    }
  });

  it('この方法だけで入れても、型検査を通る', async () => {
    const app = createApp();
    write(app, { ...filesOf('modal'), ...filesOf('data-table'), 'src/App.tsx': "import './letforge/theme/tokens.css';\nimport { Modal } from './letforge/components/Modal';\nexport const App = () => <Modal open onClose={() => {}} title=\"確認\">本文</Modal>;\n" });
    expect(await typecheck(app)).toBe('');
  });

  it('あとから letforge add をすると、何も書き換えずに引き継ぎ、更新と音の追加ができる', () => {
    const app = createApp();
    write(app, { ...filesOf('modal'), ...filesOf('button') });
    const { code, output } = letforge(app, 'add', 'modal', 'button');
    expect(code, output).toBe(0);
    expect(output).toContain('（追加 1、更新 0）');
    const config = JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8'));
    expect(config).toMatchObject({ useClient: true, components: { button: {}, modal: {} } });
    expect(letforge(app, 'update').code).toBe(0);
    expect(letforge(app, 'add', 'button', '--with-sound').code).toBe(0);
    expect(existsSync(join(app, 'src/letforge/kit/react/Button.tsx'))).toBe(true);
  });
});
