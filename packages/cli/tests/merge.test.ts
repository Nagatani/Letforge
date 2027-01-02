/** 編集したファイルに、自分の変更を残したまま新しい版を取り込む。 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Render } from '../src/merge.ts';
import { hash } from '../src/project.ts';
import { VERSION } from '../src/version.ts';
import { createApp, letforge, letforgeWith } from './helpers.ts';

const CARD = 'components/Card.module.css';
const at = (app: string, path = CARD) => join(app, 'src/letforge', path);
const read = (app: string, path = CARD) => readFileSync(at(app, path), 'utf8');
const config = (app: string) => JSON.parse(readFileSync(join(app, 'letforge.json'), 'utf8'));
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, stdio: 'ignore' });
const FIRST = '/* 前の版の 1 行目 */\n';
const MINE = '\n.mine { color: red; }\n';

/** 前の版（先頭の 1 行が違う）で入れたプロジェクト。`edit` で自分の変更を加える。 */
function oldApp(edit: (base: string) => string, version = '0.20.0') {
  const app = createApp();
  letforge(app, 'add', 'card');
  const next = read(app);
  const base = FIRST + next;
  const current = config(app);
  writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...current, version, files: { ...current.files, [CARD]: hash(base) } }));
  writeFileSync(at(app), edit(base));
  const render: Render = (asked) => (asked === version ? (name) => (name === CARD ? base : undefined) : undefined);
  return { app, base, next, render };
}

describe('変更を残した更新', () => {
  it('違う場所の変更は合わせ、もう一度実行しても変わらない', () => {
    const { app, next, render } = oldApp((base) => base + MINE);
    const dry = letforgeWith(render, app, 'update', '--dry-run');
    expect([dry.code, read(app).startsWith(FIRST)]).toEqual([0, true]);
    const { code, output } = letforgeWith(render, app, 'update', '--summary', join(app, 's.md'));
    expect([code, read(app)], output).toEqual([0, next + MINE]);
    expect(output).toContain(`自分の変更を残して更新 src/letforge/${CARD}`);
    expect(readFileSync(join(app, 's.md'), 'utf8')).toContain('## 自分の変更を残して更新したファイル');
    expect(config(app).files[CARD]).toBe(hash(next));
    expect(letforge(app, 'status').output).toContain('編集したファイル（1）');
    expect([letforge(app, 'update').code, read(app)]).toEqual([0, next + MINE]);
  });

  it('同じ場所の変更は、ファイルに触れずに差分を伝え、--conflict で両方を書き込む', () => {
    const { app, render } = oldApp((base) => base.replace(FIRST, '/* 自分の 1 行目 */\n'));
    const mine = read(app);
    const { code, output } = letforgeWith(render, app, 'update', '--summary', join(app, 's.md'));
    expect([code, read(app)]).toEqual([1, mine]);
    expect(output).toContain('--conflict');
    expect(readFileSync(join(app, 's.md'), 'utf8')).toContain(`-${FIRST}`);
    // 版の記録が新しくなったあとでも、元の内容を探し直せる
    expect(config(app).version).toBe(VERSION);
    const again = letforgeWith(render, app, 'update', '--conflict');
    expect([again.code, again.output.includes('両方の内容を書き込みました')]).toEqual([1, true]);
    for (const part of ['<<<<<<< 自分の変更\n/* 自分の 1 行目 */', `>>>>>>> Letforge ${VERSION}`]) expect(read(app)).toContain(part);
    expect(letforge(app, 'update').code).toBe(0);
  });

  it('Git の履歴にあれば、前の版を取得しない', () => {
    const { app, base, next } = oldApp((text) => text);
    git(app, 'init');
    git(app, 'add', 'src');
    git(app, 'commit', '-m', 'first');
    writeFileSync(at(app), base + MINE);
    git(app, 'commit', '-am', 'edit');
    const render = () => {
      throw new Error('取得しようとした');
    };
    expect(letforgeWith(render, app, 'update').code).toBe(0);
    expect(read(app)).toBe(next + MINE);
  });

  it('記録と違う内容は元にせず、残して伝える', () => {
    const { app, base } = oldApp((text) => text + MINE);
    const { code, output } = letforgeWith(() => () => '/* 別のもの */\n', app, 'update');
    expect([code, read(app)]).toEqual([1, base + MINE]);
    expect(output).toContain('書き出したときの内容が見つからない');
  });

  it('前から残していたファイルは、さらに前の版も探す', () => {
    const { app, next, render } = oldApp((base) => base + MINE, '0.19.0');
    writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...config(app), version: '0.21.0' }));
    const asked: string[] = [];
    letforgeWith((version, project) => (asked.push(version), render(version, project)), app, 'update');
    expect(asked).toEqual(['0.21.0', '0.20.0', '0.19.0']);
    expect(read(app)).toBe(next + MINE);
  });

  it('改行が CRLF のファイルは、CRLF のまま合わせる', () => {
    const { app, next, render } = oldApp((base) => (base + MINE).replaceAll('\n', '\r\n'));
    expect(letforgeWith(render, app, 'update').code).toBe(0);
    expect(read(app)).toBe((next + MINE).replaceAll('\n', '\r\n'));
  });

  it('新しい版と同じ直し方をしていれば、編集済みではなくなる', () => {
    const { app, next, render } = oldApp((base) => base.replace(FIRST, ''));
    expect([letforgeWith(render, app, 'update').code, read(app)]).toEqual([0, next]);
    expect(letforge(app, 'status').output).not.toContain('編集したファイル');
  });

  it('--force は、これまでどおり自分の変更を捨てる', () => {
    const { app, next, render } = oldApp((base) => base + MINE);
    expect([letforgeWith(render, app, 'update', '--force').code, read(app)]).toEqual([0, next]);
    expect(existsSync(join(app, 's.md'))).toBe(false);
  });
});
