/**
 * サブモジュールの状態確認・同期・PR 作成の補助。
 *
 *   pnpm submodules:status [--fetch]        状態を一覧表示する
 *   pnpm submodules:sync [--latest]         統合側の記録に合わせる（--latest なら元リポジトリの main に進める）
 *   pnpm submodules:pr <名前> [--run]       PR 作成までの手順を表示する（--run なら 1 つずつ確認しながら実行する）
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export interface Submodule {
  name: string;
  path: string;
  /** 元リポジトリの既定ブランチ。 */
  base: string;
}

export interface State extends Submodule {
  /** 取得済みか。false なら、ほかの値は意味を持たない。 */
  ready: boolean;
  /** ブランチ名。切り離された HEAD なら空。 */
  branch: string;
  /** 切り離された HEAD が、push 済みの作業ブランチの先端ならその名前。clone した直後はこの状態になる。 */
  published: string;
  head: string;
  /** 未コミットのファイル数。 */
  dirty: number;
  /** origin/<base> にないコミット数と、取り込んでいないコミット数。 */
  ahead: number;
  behind: number;
  /** どのリモートブランチにもないコミット数。 */
  unpushed: number;
  /** 統合側が記録しているコミットと、今の HEAD が同じか。 */
  recorded: boolean;
}

export interface Step {
  title: string;
  /** 実行するコマンド。利用者が自分で行う手順なら空。 */
  command: string[];
  note?: string;
}

const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();

export function listSubmodules(root: string): Submodule[] {
  const read = (key: string) =>
    new Map(
      git(root, 'config', '--file', '.gitmodules', '--get-regexp', `^submodule\\..*\\.${key}$`)
        .split('\n')
        .map((line): [string, string] => {
          const space = line.indexOf(' ');
          return [line.slice('submodule.'.length, space - key.length - 1), line.slice(space + 1)];
        }),
    );
  const branches = read('branch');
  return [...read('path')].map(([id, path]) => ({ name: path.split('/').at(-1)!, path, base: branches.get(id) ?? 'main' }));
}

export function inspect(root: string, submodule: Submodule): State {
  const cwd = join(root, submodule.path);
  const empty = { branch: '', published: '', head: '', dirty: 0, ahead: 0, behind: 0, unpushed: 0, recorded: true };
  if (!existsSync(join(cwd, '.git'))) return { ...submodule, ...empty, ready: false };
  const head = git(cwd, 'rev-parse', 'HEAD');
  const status = git(cwd, 'status', '--porcelain');
  const branch = git(cwd, 'branch', '--show-current');
  const [ahead, behind] = git(cwd, 'rev-list', '--left-right', '--count', `HEAD...origin/${submodule.base}`)
    .split(/\s+/)
    .map(Number);
  return {
    ...submodule,
    ready: true,
    branch,
    published: branch
      ? ''
      : (git(cwd, 'for-each-ref', '--points-at', 'HEAD', '--format=%(refname:lstrip=3)', 'refs/remotes/origin')
          .split('\n')
          .find((name) => name && name !== 'HEAD' && name !== submodule.base) ?? ''),
    head,
    dirty: status ? status.split('\n').length : 0,
    ahead: ahead!,
    behind: behind!,
    unpushed: Number(git(cwd, 'rev-list', '--count', 'HEAD', '--not', '--remotes')),
    recorded: git(root, 'ls-files', '--stage', '--', submodule.path).split(/\s+/)[1] === head,
  };
}

/** 次に何をすればよいか。問題がなければ空。 */
export function advise(state: State): string[] {
  if (!state.ready) return ['未取得です → pnpm submodules:init'];
  const { name, base, branch, dirty, ahead, behind, unpushed, recorded } = state;
  const onBase = branch === base || branch === '';
  const notes: string[] = [];
  if (dirty > 0 && onBase) notes.push(`${branch || '切り離された HEAD'} で変更しています。作業ブランチへ → pnpm submodules:pr ${name}`);
  else if (dirty > 0) notes.push('未コミットの変更があります');
  if (unpushed > 0) notes.push(`push していないコミットがあります → pnpm submodules:pr ${name}`);
  else if (ahead > 0 && dirty === 0) notes.push(`${base} に取り込まれていません。PR がまだなら → pnpm submodules:pr ${name}`);
  if (behind > 0) notes.push(`${base} が ${behind} コミット進んでいます`);
  if (!recorded) notes.push(`統合側の参照と違います → git add ${state.path}`);
  return notes;
}

/** 検査に使う npm scripts。サブモジュールにあるものだけを、この順で実行する。 */
const CHECKS = ['generate:check', 'typecheck', 'test', 'build'];

/** PR を出すまでに残っている手順。 */
export function planPullRequest(state: State, scripts: readonly string[], branchName: string): Step[] {
  const { name, path, base, branch, published, dirty, ahead } = state;
  const needsBranch = branch === base || branch === '';
  const target = needsBranch ? published || branchName : branch;
  const steps: Step[] = [];
  if (published) steps.push({ title: '作業ブランチに切り替える', command: ['git', '-C', path, 'switch', target] });
  else if (needsBranch) steps.push({ title: '作業ブランチを作る', command: ['git', '-C', path, 'switch', '-c', target] });
  for (const script of CHECKS.filter((check) => scripts.includes(check))) {
    steps.push({ title: `検査する（${script}）`, command: ['pnpm', '--filter', name, 'run', script] });
  }
  if (dirty > 0) {
    steps.push({
      title: '変更をコミットする',
      command: [],
      note: `git -C ${path} add -p && git -C ${path} commit`,
    });
  }
  if (dirty > 0 || ahead > 0) {
    steps.push(
      { title: '作業ブランチを push する', command: ['git', '-C', path, 'push', '-u', 'origin', target] },
      {
        title: 'PR を作る',
        command: ['gh', 'pr', 'create', '--base', base, '--head', target, '--fill-verbose'],
        note: `${path} の中で実行する。内容を編集してから出すには --web か --editor を付ける`,
      },
    );
  }
  return steps;
}

const quote = (arg: string) => (/^[\w./:=@-]+$/.test(arg) ? arg : `'${arg.replaceAll("'", `'\\''`)}'`);
/** 統合側のルートで実行できる形で表示する。 */
export const show = ({ command, note }: Step, path: string): string =>
  command.length === 0 ? note! : `${command[0] === 'gh' ? `cd ${path} && ` : ''}${command.map(quote).join(' ')}`;

function printStatus(states: State[]) {
  const rows = states.map((state) => [
    state.name,
    state.ready ? state.branch || `(${state.head.slice(0, 7)})` : '—',
    state.ready ? String(state.dirty) : '—',
    state.ready ? `+${state.ahead} −${state.behind}` : '—',
    state.ready ? String(state.unpushed) : '—',
    state.ready ? (state.recorded ? '一致' : '相違') : '—',
  ]);
  const head = ['名前', 'ブランチ', '未コミット', 'main との差', '未 push', '統合側の参照'];
  const width = (text: string) => [...text].reduce((sum, char) => sum + (/[\u3000-\u9fff]/.test(char) ? 2 : 1), 0);
  const widths = head.map((title, i) => Math.max(...[title, ...rows.map((row) => row[i]!)].map(width)));
  for (const row of [head, ...rows]) {
    console.log(row.map((cell, i) => cell + ' '.repeat(widths[i]! - width(cell))).join('  ').trimEnd());
  }
  const notes = states.flatMap((state) => advise(state).map((note) => `  ${state.name}: ${note}`));
  if (notes.length > 0) console.log(`\n${notes.join('\n')}`);
}

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

function run(command: string[], cwd: string): boolean {
  return spawnSync(command[0]!, command.slice(1), { cwd, stdio: 'inherit' }).status === 0;
}

function sync(root: string, states: State[], latest: boolean) {
  if (!latest) {
    // 作業中のものを切り離された HEAD に戻してしまわないよう、参照と違うものは触らない
    const busy = states.filter((state) => state.ready && (state.dirty > 0 || state.unpushed > 0));
    for (const { name } of busy) console.log(`${name}: 作業中のため、そのままにしました`);
    const paths = states.filter((state) => !busy.includes(state)).map(({ path }) => path);
    if (paths.length > 0 && !run(['git', 'submodule', 'update', '--init', '--', ...paths], root)) process.exitCode = 1;
    return;
  }
  // 作業ブランチのコミットは、main に切り替えてもブランチに残る。止めるのは未コミットの変更があるときだけ
  for (const { name, path, base, ready, dirty } of states) {
    const cwd = join(root, path);
    if (!ready || dirty > 0) {
      console.log(`${name}: ${ready ? '未コミットの変更がある' : '未取得の'}ため、そのままにしました`);
      continue;
    }
    const done =
      run(['git', 'fetch', '--quiet', '--prune', 'origin'], cwd) &&
      run(['git', 'switch', '--quiet', base], cwd) &&
      run(['git', 'merge', '--quiet', '--ff-only', `origin/${base}`], cwd);
    if (done) console.log(`${name}: ${base} の最新（${git(cwd, 'rev-parse', '--short', 'HEAD')}）に進めました`);
    else process.exitCode = 1;
  }
  console.log('\n動作を確かめてから、参照の更新をコミットしてください:\n  pnpm check && git add packages && git commit');
}

async function pullRequest(root: string, state: State, branchName: string, execute: boolean) {
  if (!state.ready) fail(advise(state).join('\n'));
  if (state.dirty === 0 && state.ahead === 0) {
    console.log(`${state.name} に、${state.base} との差はありません`);
    return;
  }
  const { scripts } = JSON.parse(readFileSync(join(root, state.path, 'package.json'), 'utf8'));
  const steps = planPullRequest(state, Object.keys(scripts ?? {}), branchName);
  if (!execute) {
    console.log(`${state.name} の PR を出すまでの手順（リポジトリのルートで実行）\n`);
    steps.forEach((step, index) => {
      console.log(`${index + 1}. ${step.title}\n   ${show(step, state.path)}`);
      if (step.command.length > 0 && step.note) console.log(`   ※ ${step.note}`);
    });
    console.log(`\n順に確認しながら実行するには: pnpm submodules:pr ${state.name} --run`);
    return;
  }
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const step of steps) {
      console.log(`\n■ ${step.title}\n  ${show(step, state.path)}`);
      if (step.command.length === 0) {
        await prompt.question('別の端末で済ませたら Enter を押してください ');
        if (inspect(root, state).dirty > 0) fail('未コミットの変更が残っています。中断しました');
        continue;
      }
      const answer = (await prompt.question('実行しますか？ [y = はい / s = 飛ばす / それ以外 = 中断] ')).trim().toLowerCase();
      if (answer === 's') continue;
      if (answer !== 'y') return console.log('中断しました');
      const cwd = step.command[0] === 'gh' ? join(root, state.path) : root;
      if (!run(step.command, cwd)) fail(`失敗しました: ${step.title}`);
    }
    console.log(`\n統合側の参照も更新してください:\n  git add ${state.path} && git commit`);
  } finally {
    prompt.close();
  }
}

async function main() {
  const root = join(import.meta.dirname, '..');
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      fetch: { type: 'boolean', default: false },
      latest: { type: 'boolean', default: false },
      run: { type: 'boolean', default: false },
      branch: { type: 'string', default: 'feat/from-letforge' },
    },
  });
  const [command, name] = positionals;
  const submodules = listSubmodules(root);
  if (values.fetch) for (const { path } of submodules) run(['git', '-C', path, 'fetch', '--quiet', '--prune'], root);
  const states = submodules.map((submodule) => inspect(root, submodule));

  if (command === 'status') return printStatus(states);
  if (command === 'sync') return sync(root, states, values.latest);
  if (command === 'pr') {
    const names = submodules.map((submodule) => submodule.name).join(' / ');
    const state = states.find((candidate) => candidate.name === name);
    if (!state) fail(`対象を指定してください: pnpm submodules:pr <${names}>`);
    return pullRequest(root, state, values.branch, values.run);
  }
  fail('使い方: node scripts/submodules.ts <status | sync | pr>');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
