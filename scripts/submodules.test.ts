import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { advise, inspect, listSubmodules, planPullRequest, show, type State } from './submodules.ts';

const temp = mkdtempSync(join(tmpdir(), 'letforge-submodules-'));
const root = join(temp, 'root');
const sub = join(root, 'packages/lib');
const git = (cwd: string, ...args: string[]) =>
  execFileSync(
    'git',
    ['-c', 'protocol.file.allow=always', '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args],
    { cwd, stdio: 'pipe' },
  );
const state = () => inspect(root, listSubmodules(root)[0]!);

beforeAll(() => {
  git(temp, 'init', '-q', '-b', 'main', 'lib');
  git(join(temp, 'lib'), 'commit', '-q', '--allow-empty', '-m', 'first');
  git(temp, 'init', '-q', '-b', 'main', 'root');
  git(root, 'submodule', '--quiet', 'add', '-b', 'main', join(temp, 'lib'), 'packages/lib');
  git(root, 'commit', '-q', '-m', 'add');
});
afterAll(() => rmSync(temp, { recursive: true, force: true }));

describe('サブモジュールの状態', () => {
  it('変更・コミット・push の段階ごとに、次の手順を示す', () => {
    expect(state()).toMatchObject({ name: 'lib', branch: 'main', dirty: 0, ahead: 0, unpushed: 0, recorded: true });
    expect(advise(state())).toEqual([]);

    writeFileSync(join(sub, 'a.txt'), 'a');
    expect(state().dirty).toBe(1);
    expect(advise(state())[0]).toContain('main で変更しています');

    git(sub, 'switch', '-q', '-c', 'feat/a');
    git(sub, 'add', '-A');
    git(sub, 'commit', '-q', '-m', 'a');
    expect(state()).toMatchObject({ branch: 'feat/a', dirty: 0, ahead: 1, unpushed: 1, recorded: false });

    git(sub, 'push', '-q', '-u', 'origin', 'feat/a');
    git(root, 'add', 'packages/lib');
    expect(state()).toMatchObject({ unpushed: 0, recorded: true });
    expect(advise(state())).toEqual([expect.stringContaining('main に取り込まれていません')]);

    git(sub, 'switch', '-q', '--detach'); // clone した直後と同じ状態
    expect(state()).toMatchObject({ branch: '', published: 'feat/a' });
    expect(planPullRequest(state(), [], 'feat/x')[0]!.command.slice(-2)).toEqual(['switch', 'feat/a']);
  });

  it('未取得のサブモジュールを見分ける', () => {
    expect(inspect(root, { name: 'none', path: 'packages/none', base: 'main' }).ready).toBe(false);
  });
});

describe('PR の手順', () => {
  const base: State = {
    name: 'lib', path: 'packages/lib', base: 'main', ready: true, branch: 'main', published: '', head: 'abc',
    dirty: 2, ahead: 0, behind: 0, unpushed: 0, recorded: true,
  };
  const commands = (state: State) => planPullRequest(state, ['build', 'test', 'dev'], 'feat/x').map((step) => show(step, state.path));

  it('main にいるときは、先に作業ブランチを作る', () => {
    const list = commands(base);
    expect(list[0]).toBe('git -C packages/lib switch -c feat/x');
    expect(list.slice(1, 3)).toEqual(['pnpm --filter lib run test', 'pnpm --filter lib run build']);
    expect(list.at(-1)).toContain('cd packages/lib && gh pr create --base main --head feat/x');
  });

  it('main へは push しない', () => {
    for (const branch of ['main', '', 'feat/y']) {
      const push = commands({ ...base, branch }).find((command) => command.includes(' push '))!;
      expect(push).toMatch(/ origin feat\/[xy]$/);
    }
  });
});
