import { PassThrough } from 'node:stream';
import { text } from 'node:stream/consumers';
import { describe, expect, it } from 'vitest';
import { mcpTools } from '../src/cli.ts';
import { respond, serve } from '../src/mcp.ts';
import { COMPONENT_NAMES } from '../src/names.ts';
import { readSources } from '../src/registry.ts';
import { llmsFiles } from '../src/render.ts';
import { createApp, letforge, write } from './helpers.ts';

describe('show', () => {
  it('props・見本・使い分けを、Markdown と JSON で返す', () => {
    const app = createApp();
    const { code, output } = letforge(app, 'show', 'select');
    expect(code).toBe(0);
    for (const part of ['5〜15 個ほど', '`options`（必須）', 'interface SelectOption', '<tl-select', '`tl-change`（`detail` は `{ value: string }`）', 'Home / End']) expect(output).toContain(part);
    expect(JSON.parse(letforge(app, 'show', 'select', '--json').output)).toMatchObject({ name: 'select', react: { name: 'Select' }, elements: [{ tag: 'tl-select' }] });
    expect(JSON.parse(letforge(app, 'show', 'select', 'tl-input', '--json').output)).toHaveLength(2);
  });

  it('プロジェクトの中では、使っている形式だけを返す', () => {
    const app = createApp();
    letforge(app, 'init', '--format', 'wc');
    expect(letforge(app, 'show', 'button').output).not.toContain('## React');
    expect(letforge(app, 'show', 'button', '--react').output).not.toContain('## Web Components');
  });

  it('名前の誤りは、近い名前と一緒に知らせる', () => {
    const { code, output } = letforge(createApp(), 'show', 'buton');
    expect([code, output]).toEqual([2, expect.stringContaining('もしかして: button')]);
  });
});

describe('llms.txt', () => {
  it('すべての部品のページがあり、show と同じ内容になる', () => {
    const files = llmsFiles(readSources());
    const app = createApp();
    for (const name of COMPONENT_NAMES) {
      expect(files.get('llms.txt')).toContain(`/llms/${name}.md)`);
      expect(files.get(`llms/${name}.md`)).toBe(letforge(app, 'show', name).output);
    }
    for (const [, path] of files.get('llms.txt')!.matchAll(/github\.io\/Letforge\/(llms\/[\w-]+\.md)/g)) expect(files.has(path!)).toBe(true);
  });
});

describe('mcp', () => {
  const ask = (app: string, method: string, params?: object) => respond({ jsonrpc: '2.0', id: 1, method, params }, mcpTools(app)) as any;
  const call = (app: string, name: string, args?: object) => ask(app, 'tools/call', { name, arguments: args }).result;

  it('道具の結果は、同じ名前のコマンドと一致する', () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    write(app, { 'src/a.css': '.a { color: #f00; }\n' });
    expect(call(app, 'show_component', { names: ['button'] }).content[0].text).toBe(letforge(app, 'show', 'button').output);
    expect(call(app, 'guide').content[0].text).toBe(letforge(app, 'guide').output);
    expect(call(app, 'check').content[0].text).toBe(letforge(app, 'check').output);
    expect(call(app, 'check').content[0].text).toContain('raw-color');
    expect(call(app, 'list_components').content[0].text.split('\n')).toHaveLength(COMPONENT_NAMES.length);
  });

  it('誤った呼び出しは、止まらずに理由を返す', () => {
    const app = createApp();
    expect(call(app, 'show_component', { names: ['nothing'] })).toMatchObject({ isError: true });
    // ファイルを変える指定は、受け付けない
    expect(call(app, 'check', { paths: ['--fix'] })).toMatchObject({ isError: true });
    expect(call(app, 'check', { paths: ['../..'] })).toMatchObject({ isError: true });
    expect(ask(app, 'tools/call', { name: 'x' }).error.code).toBe(-32602);
    expect(ask(app, 'resources/list').error.code).toBe(-32601);
  });

  it('1 行に 1 つの JSON でやり取りし、通知には答えない', async () => {
    const [input, output] = [new PassThrough(), new PassThrough()];
    serve(mcpTools(createApp()), input, output);
    input.write('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}\n{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
    input.end('{"jsonrpc":"2.0","id":2,"method":"tools/list"}\nx\n');
    setTimeout(() => output.end(), 50);
    const lines = (await text(output)).trim().split('\n').map((line) => JSON.parse(line));
    expect(lines.map(({ id }) => id)).toEqual([1, 2, null]);
    expect(lines[0].result.protocolVersion).toBe('2025-06-18');
    expect(lines[1].result.tools.map(({ name }: { name: string }) => name)).toEqual(['list_components', 'show_component', 'guide', 'check']);
  });
});
