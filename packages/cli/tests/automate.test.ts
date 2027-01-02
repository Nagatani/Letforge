/** 更新の PR を作る仕組み。ワークフローの中身は、gh と npx を偽物に替えて、手元の Git で実際に動かす。 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { changesBetween } from '../src/changes.ts';
import { LATEST, releaseUrl } from '../src/command.ts';
import { VERSION } from '../src/version.ts';
import { createApp, createPackageApp, letforge, write } from './helpers.ts';

const read = (app: string, path: string) => readFileSync(join(app, path), 'utf8');
const WORKFLOW = '.github/workflows/letforge-update.yml';
const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
/** 以前の版が書き出した中身に見せかける。編集済みのファイルは、記録だけを変える。 */
const outdate = (app: string, path: string, edited = false) => {
  const text = '/* 前の版 */\n';
  const config = JSON.parse(read(app, 'letforge.json'));
  config.files[path] = createHash('sha256').update(text).digest('hex').slice(0, 16);
  writeFileSync(join(app, 'letforge.json'), JSON.stringify(config));
  if (!edited) writeFileSync(join(app, 'src/letforge', path), text);
};
const manifest = (url: string, more = {}) => `${JSON.stringify({ type: 'module', ...more, dependencies: { letforge: url } }, null, 4)}\n`;

describe('変更履歴', () => {
  const log = '# 変更履歴\n\n## 0.3.0（x）\n\n### 追加\n\n- c\n\n## 0.2.0（x）\n\n- b\n\n## 0.1.0（x）\n\n- a\n\nこれより前の変更は、履歴を見る\n';

  it('前の版より新しい分だけを取り出す', () => {
    expect(changesBetween('0.1.0', '0.3.0', log)).toEqual([{ version: '0.3.0', text: '### 追加\n\n- c' }, { version: '0.2.0', text: '- b' }]);
    expect(changesBetween('0.1.0', '0.2.0', log).map(({ version }) => version)).toEqual(['0.2.0']);
    expect(changesBetween(undefined, '0.3.0', log).at(-1)).toEqual({ version: '0.1.0', text: '- a' });
  });

  it('この版の項目があり、利用者のリポジトリに貼っても、人や Issue へのリンクにならない', () => {
    const all = changesBetween(undefined, VERSION);
    expect(all[0]?.version).toBe(VERSION);
    for (const { version, text } of all) expect(text.replace(/`[^`]*`/g, ''), version).not.toMatch(/(?:^|\s)[@#]\w/m);
  });

  it('配布版でも読める', () => {
    const app = createPackageApp({ 'package.json': manifest(releaseUrl('0.20.0')) });
    execFileSync(process.execPath, [join(app, 'node_modules/letforge/build/cli/src/bin.js'), 'update', '--summary', join(app, 's.md'), '--cwd', app]);
    expect(read(app, 's.md')).toContain(`### ${VERSION}`);
  });
});

describe('update（URL で入れたパッケージ）', () => {
  it.each([releaseUrl('0.20.0'), 'https://nagatani.github.io/Letforge/letforge-0.20.0.tgz', LATEST])('%s の URL だけを書き換える', (url) => {
    const app = createPackageApp({ 'package.json': manifest(url) });
    expect(letforge(app, 'update', '--dry-run').code).toBe(0);
    expect(read(app, 'package.json')).toBe(manifest(url));
    expect(letforge(app, 'update', '--summary', join(app, 's.md')).code).toBe(0);
    expect(read(app, 'package.json')).toBe(manifest(releaseUrl(VERSION)));
    expect(read(app, 's.md')).toContain(`### ${VERSION}`);
  });

  it('同じ版なら何もせず、新しい版を古い版に戻さない', () => {
    const app = createPackageApp({ 'package.json': manifest(releaseUrl(VERSION)) });
    expect(letforge(app, 'update', '--summary', join(app, 's.md'))).toMatchObject({ code: 0, output: expect.stringContaining(`npx ${LATEST} update`) });
    expect(existsSync(join(app, 's.md'))).toBe(false);
    write(app, { 'package.json': manifest(releaseUrl('99.0.0')) });
    expect(letforge(app, 'update').code).toBe(2);
    expect(read(app, 'package.json')).toBe(manifest(releaseUrl('99.0.0')));
  });

  it('npm の版や、ほかの場所の URL は書き換えない', () => {
    for (const spec of ['^1.0.0', 'https://example.com/Letforge/letforge-0.1.0.tgz', 'file:letforge-0.1.0.tgz']) {
      const app = createPackageApp({ 'package.json': manifest(spec) });
      expect(letforge(app, 'update').code, spec).toBe(2);
      expect(read(app, 'package.json')).toBe(manifest(spec));
    }
  });
});

describe('update --summary（コピー）', () => {
  const card = 'components/Card.tsx';
  /** `version` から更新し、書き出した説明を返す。書き出さなければ空文字。 */
  const summary = (app: string, version = '0.20.0') => {
    const config = JSON.parse(read(app, 'letforge.json'));
    writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...config, version }));
    rmSync(join(app, 's.md'), { force: true });
    letforge(app, 'update', '--summary', join(app, 's.md'));
    return existsSync(join(app, 's.md')) ? read(app, 's.md') : '';
  };

  it('使っているファイルが変わる版だけで書き出す', () => {
    const app = createApp();
    letforge(app, 'add', 'card');
    expect(summary(app)).toBe('');
    outdate(app, card);
    expect(summary(app)).toContain(`0.20.0 から ${VERSION}`);
  });

  it('編集したファイルは、新しい版で中身が変わったときに 1 度だけ知らせる', () => {
    const app = createApp();
    letforge(app, 'add', 'card');
    write(app, { [`src/letforge/${card}`]: '// 自分のもの\n' });
    expect(summary(app)).toBe('');
    outdate(app, card, true);
    expect(summary(app)).toContain(`src/letforge/${card}`);
    expect(JSON.parse(read(app, 'letforge.json')).skipped).toHaveProperty([card]);
    expect(summary(app)).toBe('');
    // 続けて別の版で変わったら、また知らせる
    const config = JSON.parse(read(app, 'letforge.json'));
    writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...config, skipped: { [card]: 'older' } }));
    expect(summary(app)).toContain(`src/letforge/${card}`);
    // 取り込んだら、記録も消える
    letforge(app, 'update', '--force');
    expect(JSON.parse(read(app, 'letforge.json'))).not.toHaveProperty('skipped');
  });
});

describe('automate', () => {
  it('リポジトリの一番上に置き、編集したものは --force まで残す', () => {
    const app = createApp();
    expect(letforge(app, 'automate')).toMatchObject({ code: 2, output: expect.stringContaining('letforge.json') });
    git(app, 'init');
    letforge(app, 'init');
    expect(letforge(app, 'automate', '--dry-run').output).toContain('cron:');
    expect(existsSync(join(app, WORKFLOW))).toBe(false);
    expect(letforge(app, 'automate')).toMatchObject({ code: 0, output: expect.stringContaining('create and approve pull requests') });
    expect(letforge(app, 'automate').output).toContain('変更はありません');
    write(app, { [WORKFLOW]: `${read(app, WORKFLOW)}# 自分の変更\n` });
    expect(letforge(app, 'automate').code).toBe(1);
    expect(read(app, WORKFLOW)).toContain('# 自分の変更');
    expect(letforge(app, 'automate', '--force').code).toBe(0);
    expect(read(app, WORKFLOW)).not.toContain('# 自分の変更');
  });

  it('Git の外と、npm の版で入れたプロジェクトでは、理由を伝えて止まる', () => {
    const app = createApp();
    letforge(app, 'init');
    expect(letforge(app, 'automate')).toMatchObject({ code: 2, output: expect.stringContaining('Git') });
    expect(letforge(createPackageApp({ 'package.json': manifest('^1.0.0') }), 'automate')).toMatchObject({ code: 2, output: expect.stringContaining('Dependabot') });
  });

  it.each([
    ['package-lock.json', 'npm ci', 'npm run "$script"'],
    ['pnpm-lock.yaml', 'pnpm install --frozen-lockfile', 'pnpm run "$script"'],
    ['yarn.lock', 'yarn install', 'yarn run "$script"'],
    ['bun.lock', 'bun install --frozen-lockfile', 'bun run "$script"'],
  ])('%s に合う道具を使う', (lock, install, script) => {
    const app = createApp();
    git(app, 'init');
    write(app, { [lock]: '', '.nvmrc': '24\n', 'package.json': '{ "scripts": { "build": "vite build", "test": "echo no test specified" } }' });
    letforge(app, 'init');
    letforge(app, 'automate');
    const text = read(app, WORKFLOW);
    for (const part of [install, script, 'for script in build; do', 'node-version-file: ".nvmrc"']) expect(text).toContain(part);
  });

  it('モノレポでは、フォルダごとに別のファイルとブランチにする', () => {
    const root = createApp();
    git(root, 'init');
    write(root, { 'pnpm-lock.yaml': '', 'packages/my web/package.json': '{}' });
    const app = join(root, 'packages/my web');
    write(app, { 'package.json': manifest(releaseUrl('0.20.0')) });
    expect(letforge(app, 'automate').code).toBe(0);
    const text = read(root, '.github/workflows/letforge-update-packages-my-web.yml');
    for (const part of ['working-directory: "packages/my web"', 'letforge/packages-my-web/update-', 'git add -- package.json ../../pnpm-lock.yaml']) expect(text).toContain(part);
  });

  it('モノレポの一番上に検査のスクリプトがあれば、そちらを使う', () => {
    const root = createApp();
    git(root, 'init');
    write(root, { 'package-lock.json': '{}', 'package.json': '{ "scripts": { "build": "npm run build -ws", "test": "vitest run" } }', 'apps/web/package.json': '{ "scripts": { "build": "vite build" } }' });
    const app = join(root, 'apps/web');
    letforge(app, 'init');
    expect(letforge(app, 'automate').output).toContain('build、test（リポジトリの一番上');
    expect(read(root, '.github/workflows/letforge-update-apps-web.yml')).toMatch(/cd \.\.\/\.\. .*\n +for script in build test; do/);
    write(root, { 'package.json': '{}' });
    expect(letforge(app, 'automate', '--force').output).toContain('build（apps/web');
    expect(read(root, '.github/workflows/letforge-update-apps-web.yml')).not.toContain('cd ../..');
  });
});

/** ワークフローの `run:` を、書いてある順に実行する。 */
function simulate(app: string, { existing = '', refuse = false } = {}) {
  const work = join(app, '.git/simulation');
  const bin = join(work, 'bin');
  mkdirSync(bin, { recursive: true });
  const script = (name: string, body: string) => {
    writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`);
    chmodSync(join(bin, name), 0o755);
  };
  script('npx', `shift 2; exec "${process.execPath}" --disable-warning=ExperimentalWarning "${resolve(import.meta.dirname, '../src/bin.ts')}" "$@"`);
  script('npm', `echo "npm $*" >> "${work}/log"; [ "$*" != "run build" ]`);
  script('gh', `echo "gh $*" >> "${work}/log"\ncase "$*" in\n  *"--state all"*) echo "${existing}";;\n  *"--state open"*) echo 7;;\n  "pr create"*) ${refuse ? 'exit 1' : 'echo https://example.com/pull/8'};;\nesac`);
  const outputs = join(work, 'output');
  writeFileSync(outputs, '');
  const summary = join(work, 'summary.md');
  const steps = [...read(app, WORKFLOW).matchAll(/^ {6}- name: (.+)\n([\s\S]*?) {8}run: \|\n((?: {10}.*\n|\n(?= {10}))+)/gm)];
  let code = 0;
  let log = '';
  for (const [, , head, run] of steps) {
    const output = Object.fromEntries(readFileSync(outputs, 'utf8').split('\n').filter(Boolean).map((line) => line.split('=') as [string, string]));
    if (head!.includes('if:') && !output.version) continue;
    const result = spawnSync('bash', ['-e', '-c', run!.replace(/^ {10}/gm, '')], {
      cwd: app,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, LETFORGE: LATEST, SUMMARY: summary, GITHUB_OUTPUT: outputs, VERSION: output.version ?? '', BRANCH: output.branch ?? '', RUN: 'https://example.com/run' },
    });
    log += result.stdout + result.stderr;
    code = result.status ?? 1;
    if (code !== 0) break;
  }
  const file = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : '');
  return { steps: steps.length, code, log, calls: file(join(work, 'log')), summary: file(summary) };
}

describe.skipIf(process.platform === 'win32')('ワークフローの中身', () => {
  function repository(version: string) {
    const app = createApp();
    git(app, 'init', '-b', 'main');
    write(app, { '.gitignore': 'node_modules\n', 'package-lock.json': '{}', 'package.json': '{ "scripts": { "typecheck": "tsc", "build": "vite build" } }', 'AGENTS.md': '# 手順\n' });
    letforge(app, 'add', 'button', 'card');
    letforge(app, 'guide', '--write', join(app, 'AGENTS.md').slice(app.length + 1));
    write(app, { 'src/letforge/components/Card.tsx': `${read(app, 'src/letforge/components/Card.tsx')}// 自分の変更\n` });
    if (version !== VERSION) {
      outdate(app, 'components/Button.module.css');
      outdate(app, 'components/Card.tsx', true);
    }
    writeFileSync(join(app, 'letforge.json'), JSON.stringify({ ...JSON.parse(read(app, 'letforge.json')), version }));
    letforge(app, 'automate');
    git(app, 'init', '--bare', '.git/remote');
    git(app, 'remote', 'add', 'origin', join(app, '.git/remote'));
    git(app, 'add', '-A');
    git(app, 'commit', '-m', 'first');
    return app;
  }

  it('更新して検査し、結果と残したファイルを書いた PR を作り、前の版の PR を閉じる', () => {
    const app = repository('0.20.0');
    write(app, { 'build.log': '検査でできたファイル' });
    const { steps, code, log, calls, summary } = simulate(app);
    expect([steps, code], log).toEqual([4, 0]);
    expect(calls).toContain('npm ci');
    expect(calls).toMatch(new RegExp(`gh pr create --head letforge/update-${VERSION}`));
    expect(calls).toContain('gh pr close 7');
    for (const part of [`0.20.0 から ${VERSION}`, `### ${VERSION}`, 'src/letforge/components/Card.tsx', '`typecheck`: ✅', '`build`: ❌', 'https://example.com/run']) expect(summary).toContain(part);
    expect(git(app, 'ls-remote', 'origin')).toContain(`refs/heads/letforge/update-${VERSION}`);
    const files = git(app, 'show', '--name-only', '--format=', 'HEAD').split('\n');
    expect(files).toContain('letforge.json');
    expect(files).toContain('src/letforge/components/Button.module.css');
    expect(files).not.toContain('build.log');
    expect(read(app, 'src/letforge/components/Card.tsx')).toContain('// 自分の変更');
  });

  it('最新のとき、PR がすでにあるときは、何もしない', () => {
    for (const [version, options] of [[VERSION, {}], ['0.20.0', { existing: '3' }]] as const) {
      const app = repository(version);
      const { code, calls } = simulate(app, options);
      expect([code, calls.includes('pr create'), git(app, 'ls-remote', 'origin')]).toEqual([0, false, '']);
    }
  });

  it('PR を作れなければ、設定の直し方を伝えて失敗する', () => {
    const { code, log, calls } = simulate(repository('0.20.0'), { refuse: true });
    expect([code, calls.includes('pr close')]).toEqual([1, false]);
    expect(log).toContain('::error::');
  });
});
