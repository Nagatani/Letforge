import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RULE_IDS } from '../../trellislet/src/guidelines/index.ts';
import { checkProject, planFixes, writeFixes } from '../src/check.ts';
import { oldCode, run } from '../src/cli.ts';
import { readProject } from '../src/project.ts';
import { createApp, letforge } from './helpers.ts';

function put(app: string, path: string, text: string) {
  mkdirSync(dirname(join(app, path)), { recursive: true });
  writeFileSync(join(app, path), text);
}
const configure = (app: string, check: unknown) => {
  const path = join(app, 'letforge.json');
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, 'utf8')), check }));
};
const rules = (app: string, ...args: string[]) =>
  (JSON.parse(letforge(app, 'check', '--json', ...args).output).findings as Array<{ rule: string; path: string }>).map(({ rule, path }) => `${path} ${rule}`);

describe('check', () => {
  it.each(['react-modules', 'react-layer', 'wc'])('%s：すべての部品を入れた直後は、問題がない', (format) => {
    const app = createApp();
    letforge(app, 'add', '--all', '--format', format);
    put(app, 'src/main.ts', "import './letforge/theme/tokens.css';\n");
    const { code, output } = letforge(app, 'check', '--strict');
    expect(output).toBe('問題は見つかりませんでした（1 ファイル）');
    expect(code).toBe(0);
  });

  it('必須の指摘があれば 1、推奨だけなら 0（--strict で 1）を返す', () => {
    const app = createApp();
    letforge(app, 'add', 'icon-button');
    put(app, 'src/a.css', '.a { padding: 8px; }\n');
    expect(letforge(app, 'check').code).toBe(0);
    expect(letforge(app, 'check', '--strict').code).toBe(1);
    put(app, 'src/pages/A.tsx', "import { IconButton } from '../letforge';\nexport const A = () => <IconButton icon={null} />;\n");
    const { code, output } = letforge(app, 'check');
    expect(code).toBe(1);
    expect(output).toContain('src/pages/A.tsx\n  2:24  必須  ');
    expect(output).toContain('https://www.w3.org/WAI/WCAG22/');
    expect(output).toContain('必須 1、推奨 1（2 ファイル）');
  });

  it('別名の import も部品とみなし、別の場所の同名の部品は調べない', () => {
    const app = createApp();
    letforge(app, 'add', 'text-input');
    put(app, 'src/A.tsx', "import { TextInput } from '@/letforge';\nexport const A = () => <TextInput />;\n");
    put(app, 'src/B.tsx', "import { TextInput } from './my-ui';\nexport const B = () => <TextInput />;\n");
    expect(rules(app)).toEqual(['src/A.tsx field-label']);
  });

  it('パスで絞っても、ほかのファイルで宣言したトークンを見落とさない', () => {
    const app = createApp();
    letforge(app, 'init');
    put(app, 'src/vars.css', ':root { --tl-brand: #123; }\n.a { color: #f00; }\n');
    put(app, 'src/b.css', '.b { color: var(--tl-brand); }\n');
    expect(rules(app, 'src/b.css')).toEqual([]);
    expect(rules(app, './src')).toEqual(['src/vars.css raw-color']);
    expect(letforge(app, 'check', 'src/none').code).toBe(2);
    expect(letforge(app, 'check', '../').code).toBe(2);
  });

  it('依存や生成物は調べず、letforge.json の設定に従う', () => {
    const app = createApp();
    letforge(app, 'init');
    for (const path of ['dist/a.css', 'src/.cache/a.css', 'src/a.min.css', 'src/old/a.css']) put(app, path, '.a { color: #f00; }\n');
    put(app, 'src/theme.css', ':root { --tl-text: #17171a; }\n');
    expect(rules(app)).toEqual(['src/old/a.css raw-color', 'src/theme.css token-contrast']);
    configure(app, { ignore: ['./src/old/'], modes: ['light'] });
    expect(rules(app)).toEqual([]);
    configure(app, { off: { 'raw-color': '旧画面のため', 'token-contrast': '確認済み' } });
    expect(rules(app)).toEqual([]);
    // 部品を足しても、設定は消えない
    letforge(app, 'add', 'button');
    expect(JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8')).check.off).toHaveProperty('raw-color', '旧画面のため');
  });

  it('決めた言葉と違う書き方を知らせ、指示書にも載せる', () => {
    const app = createApp();
    letforge(app, 'init');
    put(app, 'src/A.tsx', 'export const A = () => <p>ユーザーを追加しました</p>;\n');
    expect(rules(app)).toEqual([]);
    configure(app, { terms: { 会員: ['ユーザー'] } });
    expect(rules(app)).toEqual(['src/A.tsx term']);
    expect(letforge(app, 'guide').output).toMatch(/会員.*ユーザー/);
  });

  it('設定の誤りを、直し方と一緒に知らせる', () => {
    const app = createApp();
    letforge(app, 'init');
    for (const [check, message] of [
      [{ off: { 'raw-color': '' } }, '外す理由'],
      [{ off: { nothing: 'x' } }, 'letforge list rules'],
      [{ ignore: 'src' }, '配列'],
      [{ terms: ['会員'] }, '使う言葉'],
      [{ terms: { 会員: 'ユーザー' } }, '使う言葉'],
      [{ terms: { 会員: ['会員'] } }, '両方'],
      [{ modes: ['sepia'] }, 'light'],
    ] as const) {
      configure(app, check);
      const { code, output } = letforge(app, 'check');
      expect([code, output]).toEqual([2, expect.stringContaining(message)]);
    }
  });

  it('letforge.json がなくても、原本のトークンで調べられる', () => {
    const app = createApp();
    put(app, 'src/a.css', '.a { color: var(--tl-text); background: var(--tl-surfase); }\n');
    expect(rules(app)).toEqual(['src/a.css token-unknown']);
  });

  it('統合ハブも、同じ規則を守っている', () => {
    expect(letforge(join(import.meta.dirname, '../../../apps/hub'), 'check', '--strict').output).toMatch(/^問題は見つかりませんでした/);
  });

  it('ひな形は、置いたままで推奨まで満たす', () => {
    const app = createApp();
    letforge(app, 'add', '--templates', 'login,list,detail,form,settings,dashboard');
    const { code, output } = letforge(app, 'check', '--strict');
    expect(output).toContain('問題は見つかりませんでした（7 ファイル）');
    expect(code).toBe(0);
  });

  it('規則の一覧を表示する', () => {
    const lines: string[] = [];
    expect(run(['list', 'rules'], { log: (text) => void lines.push(text), warn: () => {} })).toBe(0);
    for (const id of RULE_IDS) expect(lines.join('\n')).toContain(id);
  });
});

describe('guide', () => {
  it('導入した部品と形式に合わせた指示書を出力する', () => {
    const app = createApp();
    expect(letforge(app, 'guide').code).toBe(2);
    letforge(app, 'add', 'button', 'text-input', '--format', 'wc', '--preset', 'soft');
    const { code, output } = letforge(app, 'guide');
    expect(code).toBe(0);
    for (const text of ['`src/letforge`', '`soft`', '| `<tl-input>` |', '- `<tl-modal>`：', 'letforge.tgz check']) expect(output).toContain(text);
  });

  it('--checklist は、どこでも、人が確かめる項目を出力する', () => {
    const { code, output } = letforge(createApp(), 'guide', '--checklist');
    expect(code).toBe(0);
    expect(output).toContain('準拠は保証しません');
    expect(output.match(/^- \[ \] .*WCAG22/gm)!.length).toBeGreaterThan(50);
    expect(letforge(createApp(), 'guide', '--checklist', '--write', 'a.md').code).toBe(2);
  });

  it('--write は、印の外の文章を残して書き換える', () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    put(app, 'AGENTS.md', '# 自分の規則\n\n日本語で書く。\n');
    expect(letforge(app, 'guide', '--write', 'AGENTS.md').output).toContain('更新しました');
    const path = join(app, 'AGENTS.md');
    writeFileSync(path, `${readFileSync(path, 'utf8')}\n## 後ろの文章\n`);
    letforge(app, 'add', 'modal');
    letforge(app, 'guide', '--write', 'AGENTS.md');
    const text = readFileSync(path, 'utf8');
    expect(text.startsWith('# 自分の規則\n\n日本語で書く。\n\n<!-- letforge:begin')).toBe(true);
    expect(text.endsWith('<!-- letforge:end -->\n\n## 後ろの文章\n')).toBe(true);
    expect(text).toContain('| `Modal` |');
    expect(text.match(/letforge:begin/g)).toHaveLength(1);
    expect(letforge(app, 'guide', '--write', 'AGENTS.md').output).toContain('変更はありません');
  });

  it('新しいファイルも作れる。印が壊れているときと、外への書き込みは断る', () => {
    const app = createApp();
    letforge(app, 'init');
    expect(letforge(app, 'guide', '--write', 'CLAUDE.md').output).toContain('作成しました');
    put(app, 'broken.md', '<!-- letforge:begin -->\n大事な文章\n');
    expect(letforge(app, 'guide', '--write', 'broken.md').code).toBe(2);
    expect(readFileSync(join(app, 'broken.md'), 'utf8')).toContain('大事な文章');
    for (const file of ['../a.md', '/tmp/a.md', 'package.json', 'none/a.md']) expect(letforge(app, 'guide', '--write', file).code, file).toBe(2);
  });
});

describe('check --fix', () => {
  const start = () => {
    const app = createApp();
    letforge(app, 'add', 'button');
    return app;
  };
  const read = (app: string, path: string) => readFileSync(join(app, path), 'utf8');

  it('同じ大きさのトークンに替え、2 回目は何も変えない。改行は元のまま', () => {
    const app = start();
    put(app, 'src/a.css', '.a {\r\n  padding: 8px;\r\n  gap: 13px;\r\n}\r\n');
    expect(letforge(app, 'check').output).toContain('このうち 1 件は、letforge check --fix で直せます。');
    const dry = letforge(app, 'check', '--fix', '--dry-run').output;
    expect(dry).toContain('+  padding: var(--tl-space-2);');
    expect(read(app, 'src/a.css')).toContain('padding: 8px');
    expect(letforge(app, 'check', '--fix').output).toContain('直しました: src/a.css');
    const fixed = read(app, 'src/a.css');
    expect(fixed).toBe('.a {\r\n  padding: var(--tl-space-2);\r\n  gap: 13px;\r\n}\r\n');
    expect(letforge(app, 'check', '--fix').output).toContain('自動で直せるものはありませんでした');
    expect(read(app, 'src/a.css')).toBe(fixed);
    letforge(app, 'check', '--fix', '--near');
    expect(read(app, 'src/a.css')).toContain('gap: var(--tl-space-3);');
    expect(letforge(app, 'check', '--near').code).toBe(2);
  });

  it('記録した指摘は省き、増えた分だけを失敗にする', () => {
    const app = start();
    put(app, 'src/a.html', '<html><img src="a.png"></html>\n');
    expect(letforge(app, 'check').code).toBe(1);
    expect(letforge(app, 'check', '--baseline').output).toContain('今ある 2 件');
    // 行がずれても、同じ指摘とみなす
    put(app, 'src/a.html', '<!-- 注 -->\n<html><img src="a.png"></html>\n');
    expect(letforge(app, 'check')).toMatchObject({ code: 0, output: expect.stringContaining('記録済みの 2 件は省きました') });
    put(app, 'src/a.html', '<html><img src="a.png"></html>\n<img src="b.png">\n');
    const { code, output } = letforge(app, 'check');
    expect(code).toBe(1);
    expect(output).toContain('必須 1、推奨 0');
    put(app, 'src/a.html', '<html lang="ja"></html>\n');
    expect(letforge(app, 'check').output).toContain('記録にある 2 件は、もう見つかりません');
    put(app, 'letforge-baseline.json', '{');
    expect(letforge(app, 'check').code).toBe(2);
  });

  it('PR やエディタに出す形式は、リポジトリの最上位からの場所で書く', () => {
    const root = createApp();
    mkdirSync(join(root, '.git'));
    const app = join(root, 'apps/web');
    put(root, 'apps/web/src/a.html', '<img src="a.png">\n');
    expect(letforge(app, 'check', '--format', 'github').output).toMatch(/^::error file=apps\/web\/src\/a\.html,line=1,col=1,title=必須：画像に alt がない::<img> に alt がありません。%0A/);
    expect(letforge(app, 'check', '--format', 'compact').output).toMatch(/^src\/a\.html:1:1: error: .* \[img-alt\]$/);
    const sarif = JSON.parse(letforge(app, 'check', '--format', 'sarif').output);
    expect(sarif.runs[0].results[0]).toMatchObject({ ruleId: 'img-alt', level: 'error', locations: [{ physicalLocation: { artifactLocation: { uri: 'apps/web/src/a.html' } } }] });
    expect(letforge(app, 'check', '--format', 'xml').code).toBe(2);
  });
});

describe('廃止予定のものからの移行', () => {
  it('見本のプロジェクトで、予告 → 差分の提案 → 自動の書き換えを通す', () => {
    const app = createApp();
    letforge(app, 'add', 'button', 'text-input');
    put(app, 'src/A.tsx', "import { Button, TextInput } from './letforge';\nexport const A = () => (\n  <>\n    <TextInput label=\"名前\" helpText=\"姓と名\" />\n    <Button variant=\"main\">保存する</Button>\n  </>\n);\n");
    const deprecations = [
      { component: 'TextInput', prop: 'helpText', since: '9.0.0', use: '`description` を使う', to: 'description' },
      { component: 'Button', prop: 'variant', value: 'main', since: '9.0.0', use: '`primary` を使う', to: 'primary' },
    ];
    const project = readProject(app)!;
    const old = oldCode(app, project, deprecations)!;
    expect(old.text).toContain('src/A.tsx:4  <TextInput> の helpText は廃止予定です（9.0.0 から）。 → `description` を使う');
    expect(old.markdown).toContain('+    <Button variant="primary">保存する</Button>');
    const tokens = readFileSync(join(app, 'src/letforge/theme/tokens.css'), 'utf8');
    writeFixes(app, planFixes(app, checkProject(app, project, tokens, [], deprecations).findings));
    expect(readFileSync(join(app, 'src/A.tsx'), 'utf8')).toContain('<TextInput label="名前" description="姓と名" />\n    <Button variant="primary">');
    expect(oldCode(app, project, deprecations)).toBeUndefined();
  });
});
