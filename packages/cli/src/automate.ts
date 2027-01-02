/** 新しい版が出たときに更新の PR を作る、GitHub Actions の設定を組み立てる。 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { LATEST } from './command.ts';
import { hasGuide } from './notes.ts';
import { CONFIG_FILE, UsageError, type Project } from './project.ts';

interface Manager {
  lock: readonly string[];
  /** ランナーに入っていない道具を用意する。 */
  setup?: string;
  /** ロックファイルどおりに入れる。 */
  frozen: string;
  /** package.json に合わせて、ロックファイルも直す。 */
  install: string;
}

const MANAGERS: Record<string, Manager> = {
  pnpm: { lock: ['pnpm-lock.yaml'], setup: 'npm install --global pnpm', frozen: 'pnpm install --frozen-lockfile', install: 'pnpm install --no-frozen-lockfile' },
  yarn: { lock: ['yarn.lock'], setup: 'npm install --global corepack && corepack enable', frozen: 'yarn install', install: 'YARN_ENABLE_IMMUTABLE_INSTALLS=false yarn install' },
  bun: { lock: ['bun.lock', 'bun.lockb'], setup: 'npm install --global bun', frozen: 'bun install --frozen-lockfile', install: 'bun install' },
  npm: { lock: ['package-lock.json', 'npm-shrinkwrap.json'], frozen: 'npm ci', install: 'npm install' },
};

/** `cwd` から `root` まで上がりながら、最初に見つかったファイルを返す。 */
function findUp(cwd: string, root: string, names: readonly string[]): string | undefined {
  for (let dir = cwd; ; dir = dirname(dir)) {
    const found = names.find((name) => existsSync(join(dir, name)));
    if (found) return join(dir, found);
    if (dir === root || dirname(dir) === dir) return undefined;
  }
}

const quote = (text: string) => (/^[\w./-]+$/.test(text) ? text : `'${text.replaceAll("'", "'\\''")}'`);
const posix = (path: string) => path.replaceAll('\\', '/');

/** 検査に使う package.json のスクリプト。 */
function findChecks(cwd: string): string[] {
  let scripts: Record<string, unknown> = {};
  try {
    scripts = (JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')) as { scripts?: Record<string, unknown> }).scripts ?? {};
  } catch {
    // package.json がない、または壊れている。検査なしで進める
  }
  return ['typecheck', 'type-check', 'build', 'test'].filter((name) => typeof scripts[name] === 'string' && !String(scripts[name]).includes('no test specified'));
}

export interface Automation {
  name: string;
  /** リポジトリの一番上。 */
  root: string;
  /** `root` からの相対パス。 */
  path: string;
  text: string;
  /** 更新したあとに実行するスクリプト。 */
  checks: string[];
  /** それを実行するフォルダ。`root` からの相対パス。 */
  checkDir: string;
}

/** `project` は、コピーで使うときの設定。パッケージで使うなら `null`。 */
export function automation(cwd: string, project: Project | null): Automation {
  const git = findUp(cwd, '', ['.git']);
  if (!git) throw new UsageError('Git のリポジトリが見つかりません。GitHub に置くリポジトリの中で実行してください');
  const root = dirname(git);
  const sub = posix(relative(root, cwd));
  // 1 つのリポジトリに複数の組があっても、ファイルとブランチが重ならないようにする
  const slug = sub.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || (sub && 'app');
  const name = `Letforge の更新${sub ? `（${sub}）` : ''}`;
  const branch = `letforge/${slug ? `${slug}/` : ''}update-`;

  const managers = Object.entries(MANAGERS);
  const lock = findUp(cwd, root, managers.flatMap(([, { lock: names }]) => names));
  const [pm, manager] = managers.find(([, { lock: names }]) => names.some((item) => lock?.endsWith(item))) ?? ['npm', { ...MANAGERS.npm!, frozen: 'npm install --no-package-lock' }];
  const nodeFile = findUp(cwd, root, ['.nvmrc', '.node-version']);
  // モノレポでは、ほかのパッケージを先にビルドしないと検査できないことが多い。全体の手順が一番上にあれば、そちらを使う
  const top = lock ? dirname(lock) : cwd;
  const shared = top === cwd ? [] : findChecks(top);
  const checks = shared.length > 0 ? shared : findChecks(cwd);
  const checkDir = shared.length > 0 ? posix(relative(cwd, top)) : '';
  const guide = hasGuide(cwd);
  const changed = [
    ...(project ? [CONFIG_FILE, project.dir] : ['package.json', ...(lock ? [posix(relative(cwd, lock))] : [])]),
    ...(guide ? [guide] : []),
  ].map(quote);
  // コピーで使うときは、検査しないなら依存を入れる必要もない
  const install = project ? (checks.length > 0 ? manager.frozen : undefined) : manager.install;

  const text = `# Letforge の新しい版が出たら、更新して検査し、PR を作る。
# \`letforge automate\` が作ったもの。曜日や検査の内容は、自由に変えてよい。
# 説明: https://github.com/Nagatani/Letforge/blob/main/docs/update.md
name: ${JSON.stringify(name)}

on:
  schedule:
    - cron: '17 0 * * 1' # 毎週月曜日の 9:17（日本時間）。時刻は UTC で書く
  workflow_dispatch:

permissions:
  contents: write
  pull-requests: write

concurrency:
  group: letforge-update${slug && `-${slug}`}

jobs:
  update:
    runs-on: ubuntu-latest
    timeout-minutes: 30
${sub ? `    defaults:\n      run:\n        working-directory: ${JSON.stringify(sub)}\n` : ''}    env:
      LETFORGE: ${LATEST}
      SUMMARY: \${{ github.workspace }}/../letforge-update.md
      GH_REPO: \${{ github.repository }}
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      # キャッシュは使わない。npx が前の版の Letforge を使い続けるため
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          ${nodeFile ? `node-version-file: ${JSON.stringify(posix(relative(root, nodeFile)))}` : 'node-version: 24'}
          package-manager-cache: false

      - name: 新しい版にする
        id: letforge
        env:
          GH_TOKEN: \${{ github.token }}
        run: |
          version=$(npx --yes "$LETFORGE" --version)
          branch="${branch}$version"
          if [ -n "$(gh pr list --head "$branch" --state all --json number --jq '.[].number')" ]; then
            echo "$version の PR は、すでに作ってあります"
            exit 0
          fi
          # 終了コード 1 は、編集したファイルを残したという知らせ
          npx --yes "$LETFORGE" update --summary "$SUMMARY" || [ $? -eq 1 ]
          if [ ! -f "$SUMMARY" ]; then
            echo "更新するものはありません"
            exit 0
          fi
${guide ? `          npx --yes "$LETFORGE" guide --write ${quote(guide)}\n` : ''}          echo "version=$version" >> "$GITHUB_OUTPUT"
          echo "branch=$branch" >> "$GITHUB_OUTPUT"
${
  install
    ? `
      - name: 依存を入れる
        if: steps.letforge.outputs.version
        run: |
${[manager.setup, install].filter(Boolean).map((line) => `          ${line}\n`).join('')}`
    : ''
}${
    checks.length > 0
      ? `
      # 失敗しても止めず、結果を PR に書く
      - name: 検査する
        if: steps.letforge.outputs.version
        run: |
          printf '\\n## 検査の結果\\n\\n' >> "$SUMMARY"
${checkDir && `          cd ${checkDir} # 全体の手順を使う\n`}          for script in ${checks.join(' ')}; do
            if ${pm} run "$script"; then result='✅ 成功'; else result='❌ 失敗'; fi
            echo "- \\\`$script\\\`: $result" >> "$SUMMARY"
          done
`
      : ''
  }
      - name: PR を作る
        if: steps.letforge.outputs.version
        env:
          GH_TOKEN: \${{ github.token }}
          VERSION: \${{ steps.letforge.outputs.version }}
          BRANCH: \${{ steps.letforge.outputs.branch }}
          RUN: \${{ github.server_url }}/\${{ github.repository }}/actions/runs/\${{ github.run_id }}
        run: |
          printf '\\n---\\n\\n[実行の記録](%s)。ほかの CI は、PR の画面で「Approve workflows to run」を押すと動きます。\\n' "$RUN" >> "$SUMMARY"
          git config user.name 'github-actions[bot]'
          git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
          git switch --create "$BRANCH"
          git add -- ${changed.join(' ')}
          git commit --no-verify --message "Letforge を $VERSION に更新"
          gh auth setup-git
          git push --no-verify --force origin "$BRANCH"
          if ! gh pr create --head "$BRANCH" --title "Letforge を $VERSION に更新${sub ? `（${sub}）` : ''}" --body-file "$SUMMARY"; then
            echo "::error::PR を作れませんでした。Settings → Actions → General の「Allow GitHub Actions to create and approve pull requests」を有効にして、もう一度実行してください"
            exit 1
          fi
          # 前の版の PR が残っていれば閉じる。ブランチは消さない
          gh pr list --state open --limit 100 --json number,headRefName --jq '.[] | select(.headRefName | startswith("${branch}")) | select(.headRefName != env.BRANCH) | .number' |
            while read -r number; do
              gh pr close "$number" --comment "Letforge $VERSION の PR に置き換えました。"
            done
`;
  return { name, root, path: `.github/workflows/letforge-update${slug && `-${slug}`}.yml`, text, checks, checkDir: shared.length > 0 ? posix(relative(root, top)) || '.' : sub || '.' };
}

export function writeAutomation({ root, path, text }: Automation, force: boolean): 'created' | 'updated' | 'same' | 'kept' {
  const target = join(root, path);
  const current = existsSync(target) ? readFileSync(target, 'utf8').replaceAll('\r\n', '\n') : undefined;
  if (current === text) return 'same';
  if (current !== undefined && !force) return 'kept';
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text);
  return current === undefined ? 'created' : 'updated';
}
