# CLI の注意事項と困ったとき

コマンドと指定の一覧は [CLI の説明](../packages/cli/README.md) にあります。ここでは、使う前に知っておくことと、うまくいかないときの直し方をまとめます。
`npx <URL>` の部分は `letforge` と書きます。

- [最初に確かめること](#最初に確かめること)
- [npx が古い版を使い続ける](#npx-が古い版を使い続ける)
- [部品を足すとき](#部品を足すとき)
- [コピーしたファイルの扱い](#コピーしたファイルの扱い)
- [新しい版に更新する](#新しい版に更新する)
- [shadcn の CLI で入れる](#shadcn-の-cli-で入れる)
- [やめる・作り直す](#やめる作り直す)
- [プロジェクトの設定](#プロジェクトの設定)
- [check と CI](#check-と-ci)
- [困ったとき](#困ったとき)

## 最初に確かめること

1. **`package.json` のあるフォルダで実行する。** CLI は今いるフォルダに `letforge.json` と `src/letforge/` を作ります。上のフォルダに `letforge.json` があれば、間違いとみなして止まります。モノレポでは、使うパッケージのフォルダで実行するか、`--cwd packages/web` のように指定します。
2. **先にコミットしておく。** 何が変わったかを `git diff` で確かめられ、元にも戻せます。
3. **迷ったら `--dry-run` を付ける。** 対象のファイルだけを表示し、`letforge.json` も含めて何も書き込みません。
4. **`--format` と `--dir` は最初に決める。** 途中では変えられません（[作り直し](#やめる作り直す)が必要です）。

| 状況 | 形式 |
| --- | --- |
| React。迷ったとき | `react-modules`（既定） |
| React で、Tailwind CSS のクラスや自分の CSS で部品の見た目を上書きしたい | `react-layer` |
| Vue・Svelte・素の TypeScript など、React 以外 | `wc` |

どの形式も TypeScript のままコピーするので、Vite や Next.js などのビルドが必要です。ビルドなしで使うなら [Trellislet の `--js`](https://github.com/Nagatani/Trellislet/blob/main/docs/usage.md#ビルドなしで使う) を使ってください。

## npx が古い版を使い続ける

**npx は、一度取得した URL の中身を取り直しません。** `letforge.tgz` は最新版を指しますが、以前に実行したことがある PC では、そのときの版が動き続けます。`--prefer-online` を付けても変わりません。

動いている版は `letforge --version` で分かります。確実なのは、版の付いた URL です。最新の URL は [CLI の説明](../packages/cli/README.md) と [コマンドビルダー](https://nagatani.github.io/Letforge/#/builder) に出ています。

`letforge.tgz` を使い続けるなら、npx が覚えている分を消します（npm 11 で確認）。

```sh
npm cache npx ls            # letforge.tgz の行の、先頭の文字列を控える
npm cache npx rm <文字列>
```

| URL | 向いている場面 | 注意 |
| --- | --- | --- |
| [GitHub Releases](https://github.com/Nagatani/Letforge/releases) の `letforge-<版>.tgz` | 手元での `add` と更新、版を固定したい CI | 新しい版は、URL を書き換えるまで使われない |
| 公開ページの `letforge.tgz` | いつも最新版を使う CI | npm のキャッシュを復元する CI では、手元と同じく古い版が残ることがある |

公開ページ（`nagatani.github.io`）の `letforge-<版>.tgz` は、次の版が出ると 404 になります。0.21.0 までの説明にあった URL です。Releases の URL は消えません（0.19.0 以降の版があります）。

**チームで版をそろえるとき**は、Releases の URL を使います。外のサイトに頼りたくないときは、ファイルを保存してリポジトリに入れます。

```sh
mkdir -p tools
curl -o tools/letforge.tgz https://nagatani.github.io/Letforge/letforge.tgz
npx ./tools/letforge.tgz add card
```

パスは `./` から始めてください。`/Users/…` のような絶対パスでは動きません（`file:/Users/…` なら動きます）。中身を差し替えたときは、ファイル名も変えてください（`tools/letforge-<版>.tgz` など）。同じ名前では、npx が前の中身を使うことがあります。

> **古い版で `add` すると、コピー済みのファイルも古い版に戻ります。** 0.19.0 からは `letforge.json` に版を記録し、それより古い CLI では何も書かずに止まります。**0.18.0 までの CLI は、この記録を見ません。** 警告なしに書き戻すので、チーム全員が 0.19.0 以上を使ってください。

## 部品を足すとき

### 音とアイコンは、名指しした部品にだけ付く（React）

`--with-sound` と `--with-icons` は、**そのコマンドに書いた部品**に効きます。前に入れた部品や、あとから足す部品には広がりません。付いていない部品があると、足すためのコマンドを表示します。

```sh
letforge add button
letforge add modal --with-sound     # Button は無音のまま
letforge add switch                 # Switch も無音
```

鳴らしたい部品は、もう一度指定します。

```sh
letforge add button switch --with-sound
```

- 部品を足すときは、毎回同じ指定を付けてください。一度付けた配線は、指定を省いても外れません。
- Web Components 版は、ページ全体にまとめて付くので、この注意は要りません。
- 操作音のない部品（Card など）もあります。`letforge list components` の「音:」で確かめられます。どの部品に付いていないかは `letforge status` に出ます。

### 使えるアイコンは、入れた分だけ

- `--with-icons` で入るのは、部品に関連するアイコンだけです。ほかは `--icons trash,bell` で足します。
- 名前は `letforge list icons` で調べます。React では `trash` が `TrashIcon` になります。
- イラストは入りません。[Glyphlet の使い方](https://github.com/Nagatani/Glyphlet/blob/main/docs/usage.md) を見てください。

### 名前はカンマで区切り、空白を入れない

```sh
letforge add button --icons trash,bell      # 正しい
letforge add button --icons trash, bell     # bell が部品の名前とみなされ、エラーになる
```

### 画面のひな形

- 置き場所は、書き出し先の隣の `screens/` です。React 版だけにあります。
- 置いた後は自分のファイルです。部品を更新しても、ひな形は更新されません。
- `ToastProvider` の中で使います。外だと、通知を出すところで例外になります。

## コピーしたファイルの扱い

### 編集したファイルは、変更を残して更新する

書き出したときのファイルと違っていれば「編集済み」とみなし、上書きしません。`letforge update` は、**自分の変更を残したまま、新しい版の変更を合わせます。**

| 状況 | `update` がすること |
| --- | --- |
| 新しい版でも中身が変わっていない | 何もしない |
| 自分と新しい版が、違う場所を変えた | 両方の変更を合わせる |
| 同じ場所（隣の行を含む）を変えた | ファイルに触れずに残し、名前を表示する |
| 書き出したときの内容が見つからない | 同上 |

残ったファイルに取り込むには、次を実行します。両方の内容が `<<<<<<<` と `>>>>>>>` の印付きで入るので、エディタで直してください。

```sh
letforge update --conflict
```

- **合わせた結果は、行の上では正しくても、動きまでは保証しません。** `git diff` を見て、型検査とビルドを実行してください。
- 合わせるには Git が必要です。元の内容は、リポジトリの履歴から探し、なければ前の版を [GitHub Releases](https://github.com/Nagatani/Letforge/releases) から取得します（0.19.0 以降）。`letforge.json` の記録と一致したものだけを使います。
- `add` は、編集したファイルを合わせずに残します。

### 終了コード

**終了コードは 1 です。** `letforge add … && npm run build` のように続けると、後ろは実行されません。

| 終了コード | `init` / `add` / `update` / `remove` | `check` |
| --- | --- | --- |
| 0 | すべて書き出した（消した） | 指摘なし、または「推奨」だけ |
| 1 | 編集済みで残したファイルがある。`update` では、新しい版を取り込めなかったか、印を付けたファイルがある | 「必須」がある（`--strict` では「推奨」でも） |
| 2 | 指定の誤り、または CLI が古い。何も書き込まない | 指定の誤り、または調べるファイルがない |

### 整形ツールの対象から外す

**Prettier や ESLint の自動修正をかけると、触っていないファイルまで「編集済み」になり、更新できなくなります。** 導入したらすぐに外してください。書き出し先を変えたときは、パスも合わせます。

```
# .prettierignore
src/letforge/
letforge.json
```

```js
// eslint.config.js
import { globalIgnores } from 'eslint/config';

export default [globalIgnores(['src/letforge/']) /* ほかの設定 */];
```

Prettier や Biome を使っていて、外していないときは、はじめて入れたときに知らせます。Biome などでも同じように外します。Git による改行の変換（CRLF）は、編集とみなしません。

もうかけてしまった場合、変更を残した更新もうまく働きません（ほとんどの行が変わっているため）。`git diff` で自分の変更がないことを確かめてから、`letforge update --force` を実行します。

### `index.ts` は編集しない

`src/letforge/index.ts` は、部品を足すたびに作り直されます。手を入れると「編集済み」として残り、**足した部品が `./letforge` から読み込めなくなります。** 独自の入口が必要なら、別のファイルを作ってください。

読み込めない部品があれば、足りない行を表示します。直すには、`index.ts` を消して `letforge update` を実行します。

### `--force` が上書きする範囲

| コマンド | 上書きするもの |
| --- | --- |
| `letforge add button --force` | Button 自身のファイルだけ。ほかの部品や、共通のファイル（`theme/`、`index.ts` など）の変更は残る |
| `letforge add --templates list --force` | 一覧の画面だけ。それが使う部品の変更は残る |
| `letforge update --force` | **導入済みのすべてのファイル** |

- `--with-sound` や `--icons` を一緒に書くと、効果音のエンジンやアイコンのファイルも対象になります。
- 0.18.0 までは、`add` でも全部のファイルを上書きしていました。
- 1 つだけ元に戻したいときは、そのファイルを消して `letforge update` を実行します。
- 先に `--dry-run` も付けると、書き換わるファイルが分かります。

### 見た目は、できるだけ編集せずに変える

編集したファイルは、新しい版と同じ場所を変えていると、更新のたびに手で直すことになります。次の順に検討してください。

1. props（`variant`、`size` など）
2. トークンの上書き（`--tl-accent`、`--tl-radius-md` など）。自分の CSS に書く
3. 部品を包む、自分の部品を作る
4. コピーしたファイルを編集する

### `letforge.json` をコミットする

導入した内容と、各ファイルの元の状態を記録しています。**なくすと、設定の異なるファイルや編集したファイルがすべて「編集済み」の扱いになり、導入済みの部品も分からなくなります。**

- 手で書いてよいのは `check` です。`skipped` は、残したファイルの元の版の記録なので、消さないでください。`--single-preset` をやめるときだけ、`singlePreset` も `false` に書き換えます。
- ブランチを合わせて競合したら、両方の部品が `components` に残り、`version` が新しいほうになるように直し、`letforge update` を実行します。`files` の競合はどちらを選んでも構いませんが、編集済みとして残ったファイルは確かめてください。

## 新しい版に更新する

> GitHub を使っているなら、[更新の PR を自動で受け取れます](update.md)。ここでは、手で更新する方法を説明します。

`letforge update` は、導入済みのすべてのファイルを、その CLI の版にします。`add` でも同じように、名指ししていない部品まで新しくなります。

1. 変更をコミットする。
2. [版の付いた新しい URL](../packages/cli/README.md) で `letforge update` を実行する。設定は `letforge.json` から引き継ぐので、指定は要りません。
3. 編集したファイルは、[自分の変更を残したまま更新されます](#編集したファイルは変更を残して更新する)。「編集済みのため残しました」と出たものは、`letforge update --conflict` で印を付けて直します。自分の変更が要らなければ `--force` です。
4. 型検査とビルドを実行し、画面を見る。
5. `letforge guide --write AGENTS.md` を使っていれば、もう一度実行する（忘れていれば知らせます）。

いまの版と、編集したファイルの一覧は `letforge status` で見られます。

## shadcn の CLI で入れる

使い慣れた道具で試せるように、React 版（CSS Modules）の部品を [shadcn の registry](https://ui.shadcn.com/docs/registry) の形でも公開しています。`components.json` も Tailwind CSS も要りません。

```sh
npx shadcn@latest add https://nagatani.github.io/Letforge/r/button.json
```

[部品の一覧](https://nagatani.github.io/Letforge/r/registry.json)にある名前は、CLI と同じです。`src/letforge/` に、CLI と同じ内容のファイルを置きます。入口で `./letforge/theme/tokens.css` を読み込み、`./letforge/components/Button` から使ってください。

この方法では、次のことはできません。

| できないこと | 代わり |
| --- | --- |
| 効果音と、部品に合わせたアイコンの連動 | `letforge add button --with-sound --with-icons` |
| 自分の変更を残した更新（shadcn では、上書きするかどうかだけを選ぶ） | `letforge update` |
| `./letforge` からまとめて読み込む `index.ts`、画面のひな形、アイコン、動き | `letforge add` |
| `@layer` 版と Web Components 版、テーマを絞った軽い CSS、自分で作ったテーマ | `letforge init` の `--format` `--single-preset` `--theme` |
| 書き出し先の変更 | `letforge init --dir` |

**あとから CLI に移る**には、入れた部品の名前を並べて `letforge add` を実行します。

```sh
npx https://nagatani.github.io/Letforge/letforge.tgz add button modal
```

同じ版なら、置いてあるファイルは書き換わらず、`letforge.json` と `index.ts` だけが加わります。古い版を入れていた場合や編集した場合は、違うファイルを知らせて、そのまま残します。自分の変更がなければ、`--force` を付けて新しくしてください。

## やめる・作り直す

### 部品を外す

```sh
letforge remove card --dry-run    # 消えるファイルを確かめる
letforge remove card
letforge remove --icons bell      # アイコン・アニメーションは名前で
letforge remove --sound           # 効果音・動き（--motion）・校正パネル（--inspector）
```

- **フォルダからファイルを消すだけだと、次の `add` で元に戻ります。** `remove` を使ってください。
- 編集したファイルと、ほかの部品が使うファイルは消しません。
- 外した部品をまだ使っている場所があれば、ファイル名を表示します。コードは書き換えないので、自分で直してください。
- `--with-icons` で一緒に入ったアイコンは残ります。要らなければ `--icons` で外します。

使っていない部品が残っていても、アプリから読み込まなければ、React 版ではビルドの結果に含まれません。Web Components 版は `index.ts` がすべて読み込むので、外すとその分軽くなります。

### 形式や書き出し先を変える

1. コミットし、コピー先のファイルに加えた変更を控える。
2. `letforge.json` の `check` を控える。
3. `letforge.json` と `src/letforge/` を消す。
4. 新しい指定で `letforge add` を実行し、控えた内容を書き戻す。

`src/screens/` は自分のファイルなので、消さないでください。書き出し先を変えたら、`import` のパスを直します。

## プロジェクトの設定

### TypeScript

| 設定 | 内容 |
| --- | --- |
| `lib` | `ES2022` 以上と `DOM` |
| `types` | CSS Modules 版は、`*.module.css` の型が必要。Vite なら `vite/client` |
| `moduleResolution` | `bundler` |
| `noPropertyAccessFromIndexSignature` | 有効にすると、コピーしたファイルで誤りになる。使う場合は外す |
| `isolatedDeclarations` | 対応していない |

`strict`、`noUnusedLocals`、`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`、`verbatimModuleSyntax`、`erasableSyntaxOnly` は有効のままで使えます。

### Next.js など、サーバーでも描画する環境（React 版）

`package.json` に `next` などがあると、コピーするファイルに `'use client'` を付けます。サーバーコンポーネントから、そのまま読み込めます。

```tsx
// src/app/page.tsx
import { Button, LetforgeProvider } from '../letforge';
```

- ほかの環境で必要なときや、0.18.0 までに入れたファイルに付けたいときは、`letforge update --use-client` を実行します。一度付ければ、次からも付きます。
- 関数を props で渡すときは、渡す側のファイルにも `'use client'` が必要です（Next.js の決まりです）。
- 要らなくなったら、`letforge.json` の `useClient` を `false` にして `letforge update` を実行します。

テーマの属性は、ブラウザで動き始めてから `<html>` に付きます。最初の表示で色が変わって見えるのを防ぐには、同じ値を HTML にも書いておきます。

```tsx
<html lang="ja" data-theme="soft" data-mode="light" suppressHydrationWarning>
```

明るさの既定は OS の設定に従います。片方に決めるなら `initial={{ preset: 'soft', mode: 'light' }}` です。

### Web Components 版をサーバー側で読み込む

`index.ts` をサーバー側で読み込んでも誤りにはなりませんが、部品の中身が描かれるのは、ブラウザで動き始めてからです。ブラウザ側でも必ず読み込まれるようにしてください。

選んだテーマを保存するには、`--storage-key` を付けます。

```sh
letforge update --storage-key theme
```

### Tailwind CSS や、リセット CSS と一緒に使う

`react-modules` の部品は、Tailwind CSS（v4）のクラスでは上書きできません。`<Button className="px-20">` と書いても効きません。Tailwind のクラスは `@layer` の中にあり、レイヤーの外にある部品の CSS が勝つためです。

クラスで上書きしたいなら `--format react-layer` を選び、CSS の先頭で順番を決めます。後ろほど強くなります。

```css
/* アプリで最初に読み込む CSS */
@layer theme, base, trellislet, components, utilities;
@import "tailwindcss";
```

この 1 行がないと、読み込む順番によって、部品の CSS がクラスに勝ったり、リセット CSS が部品を崩したりします。

`react-layer` では、レイヤーの外に書いた CSS はすべて部品に勝ちます。`* { margin: 0; padding: 0 }` のようなリセットは、レイヤーに入れてください。

### テーマの保存

React 版は `<LetforgeProvider storageKey="theme">`、Web Components 版は `--storage-key theme` で、選んだテーマをブラウザに保存します。保存した設定があると、`initial` は使われません。あとから `initial` を変えても、すでに使っている人の表示は変わりません。全員に反映したいときは `storageKey` の名前を変えます（利用者が選んだ設定は消えます）。

### 効果音

- 最初のクリックやキー入力までは鳴りません。ブラウザの制限です。
- `--with-sound` で入るエンジンは、86 音 × 10 テーマで約 160 kB（gzip 約 38 kB）です。テーマを切り替えないなら `--single-preset` で減らせます。
- `--single-preset` で入れたら、ほかのプリセットや音のテーマに切り替えないでください。例外になります。0.20.0 からは `tokens.css` も固定したテーマだけになるので、画面の一部に `data-theme` でほかのテーマを当てているなら、`--single-preset` は使わないでください。
- 音量とミュートは `update({ volume })` と `toggleMute()` で変えます。`sound-engine` の `setVolume()` を直接呼んでも、Letforge の設定で上書きされます。
- 音を止める手段を、画面に用意してください。

## check と CI

```yaml
- run: npx --yes https://nagatani.github.io/Letforge/letforge.tgz check
```

- `--yes` を付けないと、npx が確認を待つことがあります。
- 調べるファイルが 1 つもないときは、終了コードが 2 になります（0.18.0 までは 0 でした）。フォルダの指定か `check.ignore` を確かめてください。
- 既存の画面が多いときは、`check --baseline` で今ある指摘を記録すると、増えた分だけを失敗にできます（[説明](../packages/cli/README.md#既存のプロジェクトに入れる)）。
- 新しい版で規則が増えると、コードを変えていなくても失敗することがあります。避けたいときは、[Releases の URL](#npx-が古い版を使い続ける) で版を固定します。
- 調べるのはソースコードだけです。押せる範囲や実際のコントラストは、[校正パネル](../packages/cli/README.md#画面の校正パネル)で見てください。
- 校正パネルは `if (import.meta.env.DEV)` の中で読み込みます。Next.js では `process.env.NODE_ENV === 'development'` を使います。
- `guide --write` は、`<!-- letforge:begin -->` と `<!-- letforge:end -->` に挟まれた範囲だけを書き換えます。この間に自分の文章を書くと消えます。

## 困ったとき

| 症状 | 原因と直し方 |
| --- | --- |
| 新しい指定や部品が「見つかりません」になる | [npx が古い版を使っている](#npx-が古い版を使い続ける) |
| `npx` が 404 で失敗する | 公開ページの、版の付いた URL を使っている。[Releases の URL](#npx-が古い版を使い続ける) にする |
| 足した部品が `./letforge` にない | [`index.ts` を編集した](#indexts-は編集しない)。消して `letforge update` |
| `<<<<<<<` があって型検査が通らない | `update --conflict` が付けた印。両方の内容を見て直し、印の行を消す |
| 触っていないファイルが「編集済み」になる | [整形ツール](#整形ツールの対象から外す)がかかった、または `letforge.json` をなくした |
| 音が鳴らない | 最初の操作の前、ミュート中、または[部品に配線していない](#音とアイコンは名指しした部品にだけ付くreact) |
| 部品に色や余白がない | `theme/tokens.css` を、アプリの入口で読み込んでいない |
| テーマを変えても見た目が変わらない | `LetforgeProvider` で囲んでいない。または、内側の要素に `data-theme` を直接書いている |
| `<lf-icon>` に何も出ない | その名前のアイコンを入れていない。`letforge add --icons <名前>` |
| `createContext` の誤りでビルドが止まる | [`letforge update --use-client`](#nextjs-などサーバーでも描画する環境react-版) |
| `document is not defined`（Web Components 版） | 0.19.0 で直した。`letforge update` を実行する |
| `Cannot find module './Button.module.css'` | `vite/client` などの型がない |
| 「この CLI は…プロジェクトは…で作られています」 | [npx が古い版を使っている](#npx-が古い版を使い続ける) |
| Tailwind のクラスが効かない | [`react-layer` にして、レイヤーの順番を決める](#tailwind-css-やリセット-css-と一緒に使う) |
| `letforge.json を読み込めません` | 競合の印（`<<<<<<<`）が残っていないか確かめる |

解決しないときは、実行したコマンドと出力、`letforge status` の結果を添えて [Issue](https://github.com/Nagatani/Letforge/issues) に書いてください。見せたくない内容（フォルダ名など）があれば、消してからにしてください。
