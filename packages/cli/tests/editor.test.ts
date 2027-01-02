import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COMPONENT_NAMES, elementName } from '../src/names.ts';
import { readSources } from '../src/registry.ts';
import { componentSpec, elementSpecs } from '../src/spec.ts';
import { createApp, createPackageApp, letforge, typecheck, write } from './helpers.ts';

const sources = readSources();
const json = (app: string, name: string) => JSON.parse(readFileSync(join(app, 'src/letforge/editor', name), 'utf8'));
const react = (app: string) => writeFileSync(join(app, 'package.json'), '{ "type": "module", "dependencies": { "react": "19" } }\n');

describe('部品の説明', () => {
  it.each(COMPONENT_NAMES)('%s の props・イベント・見本が、取り出せている', (name) => {
    const spec = componentSpec(sources, name);
    expect(spec.summary).not.toBe('');
    expect(spec.react.props.length).toBeGreaterThan(0);
    expect(spec.react.example).not.toBe('');
    expect(spec.elementExample).not.toMatch(/undefined|dx-/);
    expect(spec.elements.length).toBeGreaterThan(0);
    for (const { props, events, description } of spec.elements) {
      expect(description).not.toBe('');
      for (const { name: prop, type } of props) expect(type, prop).not.toBe('unknown');
      for (const { name: event, detail } of events) expect(detail ?? '', event).not.toContain(': unknown');
    }
  });

  it('要素の props とイベントは、実装と一致する', async () => {
    // jsdom を使わずに、クラスの定義だけを読む
    for (const file of new Set(COMPONENT_NAMES.map(elementName))) {
      const module = (await import(`../../trellislet/src/web-components/${file}.ts`)) as Record<string, { props?: object; data?: object }>;
      const source = sources.get(`trellislet/src/web-components/${file}.ts`)!;
      const specs = elementSpecs(source);
      expect(specs.map(({ tag }) => tag).sort()).toEqual([...new Set([...source.matchAll(/\.define\('(tl-[\w-]+)'\)/g)].map((match) => match[1]))].sort());
      for (const { className, props } of specs) {
        const actual = module[className]!;
        expect(props.map((prop) => prop.name), className).toEqual(Object.keys({ ...actual.props, ...actual.data }));
      }
      const emitted = new Set([...source.matchAll(/emit\(([^{;]*)/g)].flatMap(([, first]) => first!.match(/(?<=')tl-[\w-]+(?=')/g) ?? []));
// 共通の処理（lib/）から出すものは、クラスのコメントから拾っている
      expect(specs.flatMap(({ events }) => events.map((event) => event.name)), file).toEqual(expect.arrayContaining([...emitted]));
    }
  });
});

describe('エディタの補完と型', () => {
  it('入れた部品の分だけを置き、属性の候補を含める', () => {
    const app = createApp();
    letforge(app, 'add', 'button', '--format', 'wc');
    const { tags } = json(app, 'vscode.json');
    expect(tags.map((tag: { name: string }) => tag.name)).toEqual(['tl-button']);
    const variant = tags[0].attributes.find((item: { name: string }) => item.name === 'variant');
    expect(variant.values.map((item: { name: string }) => item.name)).toEqual(['primary', 'secondary', 'outline', 'ghost', 'danger']);
    letforge(app, 'add', 'tabs');
    expect(json(app, 'custom-elements.json').modules.flatMap((module: any) => module.declarations.map((item: any) => item.tagName))).toEqual(['tl-button', 'tl-tab-panel', 'tl-tabs']);
    expect(json(app, 'web-types.json').contributions.html.elements).toHaveLength(3);
    letforge(app, 'remove', 'tabs');
    expect(json(app, 'vscode.json').tags).toHaveLength(1);
  });

  it('React で、型を手書きせずに使え、誤りも見つかる', async () => {
    const app = createApp();
    react(app);
    letforge(app, 'add', '--all', '--format', 'wc');
    write(app, {
      'src/App.tsx': `import { useRef } from 'react';
import type { TlModal } from './letforge/web-components/tl-modal';
export function App() {
  const modal = useRef<TlModal>(null);
  return (
    <>
      <tl-button variant="outline" icon-only disabled={false} className="a" onClick={() => modal.current?.show()} ontl-change={(event) => event.detail.pressed satisfies boolean | null}>開く</tl-button>
      <tl-modal ref={modal} heading="確認" ontl-close={(event) => void event.detail}>本文</tl-modal>
      <tl-select label="言語" options={[{ value: 'ja', label: '日本語' }]} ontl-change={(event) => event.detail.value satisfies string} />
    </>
  );
}
`,
    });
    expect(await typecheck(app)).toBe('');
    write(app, { 'src/App.tsx': `export const A = () => <tl-button variant="huge" />;\nexport const B = () => <tl-select ontl-change={(event) => event.detail.nothing} />;\n` });
    const errors = await typecheck(app);
    expect(errors).toContain('App.tsx(1,');
    expect(errors).toContain('App.tsx(2,');
  });

  it('使っていないフレームワークの型は置かない', async () => {
    const app = createApp();
    letforge(app, 'add', 'button', '--format', 'wc');
    expect(Object.keys(JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8')).files).filter((name) => name.startsWith('editor/'))).toEqual(['editor/custom-elements.json', 'editor/vscode.json', 'editor/web-types.json']);
    react(app);
    letforge(app, 'update');
    expect(readFileSync(join(app, 'src/letforge/editor/react.d.ts'), 'utf8')).toContain('IntrinsicElements');
    expect(await typecheck(app)).toBe('');
  });
});

describe('パッケージ版', () => {
  it('React の型を、1 行で読み込める', async () => {
    const app = createPackageApp({
      'src/App.tsx': `import type {} from 'letforge/types/react';
import 'letforge/elements';
export const App = () => <tl-switch checked ontl-change={(event) => event.detail.checked satisfies boolean}>通知</tl-switch>;
`,
    });
    expect(await typecheck(app)).toBe('');
    write(app, { 'src/App.tsx': "import type {} from 'letforge/types/react';\nexport const App = () => <tl-button variant=\"huge\" />;\n" });
    expect(await typecheck(app)).toContain('huge');
    const manifest = JSON.parse(readFileSync(join(app, 'node_modules/letforge/dist/editor/custom-elements.json'), 'utf8'));
    for (const { path } of manifest.modules) expect(existsSync(join(app, 'node_modules/letforge/dist', path)), path).toBe(true);
  });
});
