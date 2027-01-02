# 開発の手引き

Letforge は、Plucklet・Glyphlet・Trellislet を git submodule として取り込んでいます。
統合環境で見つけた改善は、できるだけ元のリポジトリへ PR で戻します。

## 準備

Node.js 24.15 以上、[pnpm](https://pnpm.io/ja/installation)、[GitHub CLI](https://cli.github.com/)（PR を作る場合）が必要です。

```sh
git clone --recurse-submodules https://github.com/Nagatani/Letforge.git
cd Letforge
pnpm install
pnpm dev          # 統合ハブを起動
```

`--recurse-submodules` を付け忘れたときは `pnpm submodules:init` を実行します。

| コマンド | 内容 |
| --- | --- |
| `pnpm check` | 型検査、テスト、ビルドをすべて実行する |
| `pnpm letforge <...>` | 手元の CLI を実行する |
| `pnpm submodules:status` | サブモジュールのブランチ、未コミットの変更、`main` との差を一覧表示する（`--fetch` で最新を取得してから） |
| `pnpm submodules:sync` | 統合側が記録しているコミットに合わせる |
| `pnpm submodules:sync --latest` | 元リポジトリの `main` の最新に進める |
| `pnpm submodules:pr <名前>` | PR を出すまでの手順を表示する（`--run` で確認しながら実行） |

## どこを直すか

| 直したいもの | 場所 |
| --- | --- |
| 部品そのものの見た目や挙動、アイコンの形、音色 | サブモジュール（PR が必要） |
| 部品・アイコン・音の組み合わせ方、プリセット | `packages/kit` |
| 別案件へのコピーの仕方 | `packages/cli` |
| デモ画面 | `apps/hub` |

サブモジュールは単独で使われるリポジトリです。Letforge 専用の処理を入れず、どの利用者にも役立つ形にします。

## サブモジュールへ PR を出す

### 1. 作業ブランチで直す

```sh
git -C packages/trellislet switch -c feat/your-change
```

サブモジュールは TypeScript のまま参照しているので、`pnpm dev` の画面にすぐ反映されます。
Trellislet は `src/components/` を直したあと、`pnpm --filter trellislet generate` で残りの形式を作り直してください。

### 2. 検査してコミットし、PR を作る

```sh
pnpm submodules:pr trellislet          # 手順を表示
pnpm submodules:pr trellislet --run    # 1 つずつ確認しながら実行
```

`main` で作業していたときは、最初に作業ブランチの作成を案内します（名前は `--branch` で指定）。
`main` へ直接 push することはありません。

### 3. 統合側の参照を更新する

PR がマージされる前でも、push 済みの作業ブランチを参照できます。

```sh
git add packages/trellislet
git commit -m "Trellislet を更新（◯◯に対応）"
```

> **push していないコミットを参照しない。** ほかの環境や CI で取得できなくなります。
> 先に `pnpm submodules:status` で「未 push」が 0 であることを確かめてください。

### 4. マージされたら `main` に戻す

squash でマージすると、作業ブランチのコミットは `main` の履歴に残りません。早めに参照を `main` へ移します。

```sh
pnpm submodules:sync --latest
pnpm install        # サブモジュールの依存が変わっていれば pnpm-lock.yaml に反映される
pnpm check
git add packages pnpm-lock.yaml && git commit -m "サブモジュールを main の最新に更新"
```

## 部品を増やすとき

Trellislet に部品が増えたら、統合側では次を行います。漏れがあればテストが失敗します。

1. `packages/kit/src/core/components.ts` に、音とアイコンの関係を書く
2. 音やアイコンを付けるなら `packages/kit/src/react/<名前>.tsx` を作り、`index.ts` に加える

新しい部品は、Trellislet の `src/guidelines/status.ts` で「試験中」から始めます。マイナー版を 1 つ以上はさみ、props やイベントを変えずに済んだら外します。

## 名前や指定を廃止するとき

1. 新しい書き方を加え、古いほうも動くまま残す。型に `@deprecated` を付ける。
2. Trellislet の `src/guidelines/status.ts` の `DEPRECATIONS` に、代わりの書き方を加える。名前を替えるだけで済むなら `to` も書く。`update`・`check`・`check --fix` が、これを使って案内する。
3. CHANGELOG の「確かめること」に書き、マイナー版として出す。
4. 次のメジャー版で、古いほうと `DEPRECATIONS` の項目を外す。`1.0.0` までは、予告からマイナー版を 2 つ以上はさめば外してよい。

## 音を増やすとき

1. Plucklet の `catalog.ts` と `themes/` に、全テーマ分のレシピを加える
2. `npm run calibrate` で音量を揃え、`npm run audit:audio` で確かめる
3. 部品の操作で鳴らすなら `packages/kit/src/core/events.ts` の対応表と `components.ts` に加える

## 新しい版を出す

1. `package.json`、`packages/cli/package.json`、`packages/cli/src/version.ts` の版を上げる。文書の URL も合わせる（テストで検査）。
2. `CHANGELOG.md` に項目を書く。この内容が Releases の説明と、利用者に届く更新の PR に載る。人の名前や Issue の番号（`@` や `#` で始まるもの）は、利用者のリポジトリでリンクになるので書かない（テストで検査）。
3. `main` にマージすると、CI が検査のあとに [GitHub Releases](https://github.com/Nagatani/Letforge/releases) へ tarball を置き、公開ページを新しくする。同じ版がすでにあれば、Releases は変えない。

**公開した Releases のファイルを、消したり差し替えたりしない。** 利用者のロックファイルがその URL と中身を記録しているので、インストールできなくなる。

## npm に公開する

公開するのは、ハブと同じ場所に置いている tarball（`node packages/cli/scripts/pack.ts` が作るもの）です。一度公開した版は、原則として取り消せず、同じ番号で出し直すこともできません。先に `tar -tzf <ファイル>` などで中身を確かめてください。

### はじめて公開するとき（1 回だけ）

npm のアカウントが必要です。CI からの自動公開は、パッケージがすでにあることを前提とするので、最初だけ手で公開します。

1. 版を `1.0.0` にする。`0.x` のままだと、利用者の `npm update` で次のマイナー版に上がらない。
2. `docs/package.md`、`docs/update.md`、`packages/cli/NPM.md` の「npm には公開していません」と URL での入れ方を、`npm install letforge` に直し、マージする。
3. `npm login` のあと、CI と同じ中身を作って公開する。

   ```sh
   node packages/cli/scripts/pack.ts /tmp/letforge
   npm publish /tmp/letforge/letforge-1.0.0.tgz --access public
   ```

4. npmjs.com のパッケージの設定で、Trusted Publisher に GitHub Actions を加える（リポジトリ `Nagatani/Letforge`、ワークフロー `ci.yml`、環境 `npm`）。パスワードやトークンを GitHub に置かずに済む。npm の文書によると、設定は 2 日以内に公開が成功しないと無効になるので、次の版を出す直前に行う。
5. GitHub のリポジトリに、変数 `NPM_PUBLISH` を `true` で作る（Settings → Secrets and variables → Actions → Variables）。

### 2 回目から

版を上げて `main` にマージすると、CI が検査のあとに公開します。同じ版がすでにあれば何もしません。自動公開を止めるには、`NPM_PUBLISH` を消します。

版の上げ方は[更新の約束](docs/package.md#更新の約束)に従い、`CHANGELOG.md` に変更点を書きます。`packages/cli/tests/api.txt` から名前が減る変更は、メジャー版でだけ行います。

## 約束

- `packages/kit` と `packages/cli` に、実行時の外部依存を加えない。
- `main` へは PR を通す。CI（`pnpm check` と同じ内容）が通ってからマージする。
- CLI の出力を変えたら、`packages/cli/package.json` と `src/version.ts` のバージョンを上げる。README の URL も合わせる（テストで検査）。
  URL が同じままだと `npx` のキャッシュが使われ、以前使った人に変更が届かない。
