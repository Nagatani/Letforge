# CLI の注意事項と困ったとき

コマンドと指定の一覧は [CLI の説明](../packages/cli/README.md) にあります。ここでは、使う前に知っておくことと、うまくいかないときの直し方をまとめます。
`npx <URL>` の部分は `letforge` と書きます。

- [最初に確かめること](#最初に確かめること)
- [npx が古い版を使い続ける](#npx-が古い版を使い続ける)
- [部品を足すとき](#部品を足すとき)
- [コピーしたファイルの扱い](#コピーしたファイルの扱い)
- [新しい版に更新する](#新しい版に更新する)
- [やめる・作り直す](#やめる作り直す)
- [プロジェクトの設定](#プロジェクトの設定)
- [check と CI](#check-と-ci)
- [困ったとき](#困ったとき)

## 最初に確かめること

1. **`package.json` のあるフォルダで実行する。** CLI は今いるフォルダに `letforge.json` と `src/letforge/` を作り、上の階層は探しません。`src/` などで実行すると、そこにもう 1 組できます。モノレポでは、使うパッケージのフォルダで実行するか、`--cwd packages/web` のように指定します。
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

確実なのは、版の付いた URL です。最新の URL は [CLI の説明](../packages/cli/README.md) と [コマンドビルダー](https://nagatani.github.io/Letforge/#/builder) に出ています。

`letforge.tgz` を使い続けるなら、npx が覚えている分を消します（npm 11 で確認）。

```sh
npm cache npx ls            # letforge.tgz の行の、先頭の文字列を控える
npm cache npx rm <文字列>
```

| URL | 向いている場面 | 注意 |
| --- | --- | --- |
| `letforge-<版>.tgz` | 手元での `add` と更新 | 次の版が出ると 404 になる。スクリプトや CI に書かない |
| `letforge.tgz` | CI | npm のキャッシュを復元する CI では、手元と同じく古い版が残ることがある |

**チームで版をそろえるとき**や、同じ版をずっと使うときは、ファイルを保存してリポジトリに入れます。

```sh
mkdir -p tools
curl -o tools/letforge.tgz https://nagatani.github.io/Letforge/letforge.tgz
npx ./tools/letforge.tgz add card
```

中身を差し替えたときは、ファイル名も変えてください（`tools/letforge-<版>.tgz` など）。同じ名前では、npx が前の中身を使うことがあります。

> **古い版で `add` すると、コピー済みのファイルも古い版に戻ります。** `letforge.json` に版は記録されないので、警告は出ません。`git diff` に身に覚えのない変更があれば、版を疑ってください。

## 部品を足すとき

### 音とアイコンは、名指しした部品にだけ付く（React）

`--with-sound` と `--with-icons` は、**そのコマンドに書いた部品**に効きます。前に入れた部品や、あとから足す部品には広がりません。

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
- 操作音のない部品（Card など）もあります。`letforge list components` の「音:」で確かめられます。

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

### 編集したファイルは残り、終了コードが 1 になる

書き出したときのファイルと違っていれば「編集済み」とみなし、上書きせずに名前を表示します。ほかのファイルは更新されています。

**終了コードは 1 です。** `letforge add … && npm run build` のように続けると、後ろは実行されません。

| 終了コード | `init` / `add` | `check` |
| --- | --- | --- |
| 0 | すべて書き出した | 指摘なし、または「推奨」だけ |
| 1 | 残したファイルがある | 「必須」がある（`--strict` では「推奨」でも） |
| 2 | 指定の誤り。何も書き込まない | 指定の誤り |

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

Biome などでも同じように外します。Git による改行の変換（CRLF）は、編集とみなしません。

もうかけてしまった場合は、`git diff` で自分の変更がないことを確かめてから、`--force` を付けて実行します。

### `index.ts` は編集しない

`src/letforge/index.ts` は、部品を足すたびに作り直されます。手を入れると「編集済み」として残り、**足した部品が `./letforge` から読み込めなくなります。** 独自の入口が必要なら、別のファイルを作ってください。

直すには、`index.ts` を消して、もう一度 `letforge init` を実行します。

### `--force` は、名指しした部品以外も上書きする

**`letforge add button --force` は、Button だけでなく、導入済みのすべてのファイルを元に戻します。** 同じコマンドの `--templates` に書いた画面も上書きします。

1 つだけ元に戻したいときは、そのファイルを消して `letforge init` を実行します。先に `--force --dry-run` を付けると、書き換わるファイルが分かります。

### 見た目は、できるだけ編集せずに変える

編集したファイルは、以後の改善を受け取れません。次の順に検討してください。

1. props（`variant`、`size` など）
2. トークンの上書き（`--tl-accent`、`--tl-radius-md` など）。自分の CSS に書く
3. 部品を包む、自分の部品を作る
4. コピーしたファイルを編集する

### `letforge.json` をコミットする

導入した内容と、各ファイルの元の状態を記録しています。**なくすと、設定の異なるファイルや編集したファイルがすべて「編集済み」の扱いになり、導入済みの部品も分からなくなります。**

- 手で書いてよいのは `check` です。部品を外すときと `--single-preset` をやめるときだけ、`components` と `singlePreset` も書き換えます。
- ブランチを合わせて競合したら、両方の部品が `components` に残るように直し、`letforge init` を実行します。`files` の競合はどちらを選んでも構いませんが、編集済みとして残ったファイルは確かめてください。

## 新しい版に更新する

`init` か `add` を実行すると、**指定した部品だけでなく、導入済みのすべてのファイル**が、その CLI の版になります。

1. 変更をコミットする。
2. [版の付いた新しい URL](../packages/cli/README.md) で `letforge init` を実行する。設定は `letforge.json` から引き継ぐので、指定は要りません。
3. 「編集済みのため残しました」と出たファイルを確かめる。新しいファイルと古いファイルが混ざるので、型検査で誤りになることがあります。取り込むには `--force` を付けて実行し、`git diff` を見ながら自分の変更を書き戻します。
4. 型検査とビルドを実行し、画面を見る。
5. `letforge guide --write AGENTS.md` を使っていれば、もう一度実行する。

## やめる・作り直す

### 部品を外す

外すコマンドはありません。フォルダからファイルを消すだけだと、次の `add` で元に戻ります。

1. `letforge.json` の `components` から、その部品の行を消す。
2. `letforge init` を実行する。`index.ts` から外れます。
3. ほかの部品が使っていなければ、`components/Card.tsx` などのファイルを消す。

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
| `lib` | React 版は `ES2023` 以上と `DOM`。古いと DataTable などで `toSorted` の誤りになる |
| `types` | CSS Modules 版は、`*.module.css` の型が必要。Vite なら `vite/client` |
| `moduleResolution` | `bundler` |
| `exactOptionalPropertyTypes` `noPropertyAccessFromIndexSignature` | 有効にすると、コピーしたファイルで誤りになる。使う場合は外す |
| `isolatedDeclarations` | 対応していない |

`strict`、`noUnusedLocals`、`noUncheckedIndexedAccess`、`verbatimModuleSyntax`、`erasableSyntaxOnly` は有効のままで使えます。

### Next.js など、サーバーでも描画する環境（React 版）

コピーしたファイルに `'use client'` は付いていません。サーバーコンポーネントから `./letforge` を直接読み込むと、`createContext` の誤りでビルドが止まります。**間に 1 つファイルを挟んでください。**

```tsx
// src/app/ui.tsx
'use client';
export { Button, LetforgeProvider, Modal } from '../letforge';
```

```tsx
// src/app/page.tsx
import { Button, LetforgeProvider } from './ui';
```

`index.ts` に `'use client'` を書き足すと、編集済みの扱いになります。別のファイルにしてください。

テーマの属性は、ブラウザで動き始めてから `<html>` に付きます。最初の表示で色が変わって見えるのを防ぐには、同じ値を HTML にも書いておきます。

```tsx
<html lang="ja" data-theme="soft" data-mode="light" suppressHydrationWarning>
```

明るさの既定は OS の設定に従います。片方に決めるなら `initial={{ preset: 'soft', mode: 'light' }}` です。

### Web Components 版をサーバー側で読み込む

`index.ts` は読み込んだ時点で `document` を使うため、**サーバー側で読み込むと例外になります。** Nuxt・SvelteKit・Astro などでは、ブラウザでだけ読み込んでください。

```ts
// ブラウザで動く処理（onMounted、onMount、<script> など）の中で
await import('./letforge');
```

`index.ts` は設定を保存しません。`storageKey` を使いたいときは、`./letforge` の代わりに自分の入口を作ります。両方を読み込むと、操作音が重なります。

```ts
// src/ui.ts
import './letforge/theme/tokens.css';
import './letforge/web-components/tl-button'; // 使う要素を並べる
import { startLetforge } from './letforge/kit/elements';

export const letforge = startLetforge({ initial: { preset: 'soft' }, storageKey: 'theme' });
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

`storageKey` を付けると、選んだテーマがブラウザに保存されます。保存した設定があると、`initial` は使われません。あとから `initial` を変えても、すでに使っている人の表示は変わりません。全員に反映したいときは `storageKey` の名前を変えます（利用者が選んだ設定は消えます）。

### 効果音

- 最初のクリックやキー入力までは鳴りません。ブラウザの制限です。
- `--with-sound` で入るエンジンは、86 音 × 10 テーマで約 160 kB（gzip 約 38 kB）です。テーマを切り替えないなら `--single-preset` で減らせます。
- `--single-preset` で入れたら、ほかのプリセットや音のテーマに切り替えないでください。例外になります。
- 音量とミュートは `update({ volume })` と `toggleMute()` で変えます。`sound-engine` の `setVolume()` を直接呼んでも、Letforge の設定で上書きされます。
- 音を止める手段を、画面に用意してください。

## check と CI

```yaml
- run: npx --yes https://nagatani.github.io/Letforge/letforge.tgz check
```

- `--yes` を付けないと、npx が確認を待つことがあります。
- **調べるファイルが 1 つもないときも、終了コードは 0 です。** 最初に、出力の最後にあるファイル数を確かめてください。フォルダを間違えていても、合格に見えます。
- 新しい版で規則が増えると、コードを変えていなくても失敗することがあります。避けたいときは、[ファイルを保存して](#npx-が古い版を使い続ける)版を固定します。
- 調べるのはソースコードだけです。押せる範囲や実際のコントラストは、[校正パネル](../packages/cli/README.md#画面の校正パネル)で見てください。
- 校正パネルは `if (import.meta.env.DEV)` の中で読み込みます。Next.js では `process.env.NODE_ENV === 'development'` を使います。
- `guide --write` は、`<!-- letforge:begin -->` と `<!-- letforge:end -->` に挟まれた範囲だけを書き換えます。この間に自分の文章を書くと消えます。

## 困ったとき

| 症状 | 原因と直し方 |
| --- | --- |
| 新しい指定や部品が「見つかりません」になる | [npx が古い版を使っている](#npx-が古い版を使い続ける) |
| `npx` が 404 で失敗する | 版の付いた URL が古い。最新の URL にする |
| 足した部品が `./letforge` にない | [`index.ts` を編集した](#indexts-は編集しない)。消して `letforge init` |
| 触っていないファイルが「編集済み」になる | [整形ツール](#整形ツールの対象から外す)がかかった、または `letforge.json` をなくした |
| 音が鳴らない | 最初の操作の前、ミュート中、または[部品に配線していない](#音とアイコンは名指しした部品にだけ付くreact) |
| 部品に色や余白がない | `theme/tokens.css` を、アプリの入口で読み込んでいない |
| テーマを変えても見た目が変わらない | `LetforgeProvider` で囲んでいない。または、内側の要素に `data-theme` を直接書いている |
| `<lf-icon>` に何も出ない | その名前のアイコンを入れていない。`letforge add --icons <名前>` |
| `createContext` の誤りでビルドが止まる | [`'use client'` のファイルを挟む](#nextjs-などサーバーでも描画する環境react-版) |
| `document is not defined` | [ブラウザでだけ読み込む](#web-components-版をサーバー側で読み込む) |
| `Cannot find module './Button.module.css'` | `vite/client` などの型がない |
| `toSorted` が存在しないと言われる | `lib` を `ES2023` 以上にする |
| Tailwind のクラスが効かない | [`react-layer` にして、レイヤーの順番を決める](#tailwind-css-やリセット-css-と一緒に使う) |
| `letforge.json を読み込めません` | 競合の印（`<<<<<<<`）が残っていないか確かめる |

解決しないときは、実行したコマンド、CLI の URL、`letforge.json`、出力を添えて [Issue](https://github.com/Nagatani/Letforge/issues) に書いてください。`letforge.json` に見せたくない内容（`check` の理由など）があれば、消してからにしてください。
