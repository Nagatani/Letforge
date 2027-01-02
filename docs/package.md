# パッケージとして使う

`letforge` を依存に加えて、`import` して使う方法です。コピーしたファイルを持たないので、更新は、依存の版を上げるだけで済みます。

```sh
npm install https://github.com/Nagatani/Letforge/releases/download/v0.28.0/letforge-0.28.0.tgz
```

> **npm には公開していません。** `npm install letforge` とは書かず、必ず上の URL を指定してください（同じ名前の別のパッケージが入るおそれがあります）。

- [コピーとの違い](#コピーとの違い)
- [使い始める](#使い始める)
- [入口の一覧](#入口の一覧)
- [見た目を変える](#見た目を変える)
- [更新する](#更新する)
- [更新の約束](#更新の約束)
- [コピーから切り替える](#コピーから切り替える)
- [注意すること](#注意すること)

## コピーとの違い

| | パッケージ | CLI でコピー |
| --- | --- | --- |
| 更新 | [自動の PR](update.md)、または `letforge update` で URL を新しくする | [自動の PR](update.md)、または `letforge update` を実行する |
| 手元に置くファイル | なし | 使う部品のファイルと `letforge.json` |
| 見た目の変更 | props とトークン。中身を変えたい部品だけ取り出す | ファイルを直接編集できる |
| 部品を足す | 何もしなくても、すべて使える | `letforge add` |

迷ったらパッケージをお勧めします。コピーが向いているのは、多くの部品の中身を書き換えるときや、依存を増やせないときです。

## 使い始める

### React

React 19 以上が必要です。

```tsx
// アプリの入口
import 'letforge/styles.css';
import { LetforgeProvider } from 'letforge/react';

<LetforgeProvider initial={{ preset: 'soft' }} storageKey="theme">
  <App />
</LetforgeProvider>
```

```tsx
import { Button, Icon } from 'letforge/react';
import { TrashIcon } from 'letforge/icons';

<Button variant="danger" leadingIcon={<Icon of={TrashIcon} />}>削除</Button>
```

Next.js でもそのまま使えます。サーバーコンポーネントからも読み込めます。関数を props で渡すときは、渡す側のファイルに `'use client'` が必要です。

### 効果音を鳴らす

音のデータは gzip 後で約 34 kB あるので、使う人だけが読み込みます。`engine` に渡すと、すべての部品で鳴るようになります。

```tsx
import { sounds } from 'letforge/sound';

<LetforgeProvider initial={{ preset: 'soft' }} engine={sounds}>
```

### Web Components

```ts
import 'letforge/tokens.css';
import { startLetforge } from 'letforge/elements';

export const letforge = startLetforge({ initial: { preset: 'soft' } });
```

読み込むと、すべての `tl-*` 要素と `<lf-icon>` が使えます。音を鳴らすなら、こちらも `engine: sounds` を渡します。

`<lf-icon>` の線画以外の描き方は、選ばれたときに読み込みます。それまでの一瞬は線画で表示されます。

エディタの補完と型もあります。

- React・Vue・Svelte の型：`src/` の中の `.d.ts` か入口のファイルに、`import type {} from 'letforge/types/react';`（`vue`、`svelte`）と 1 度だけ書きます。
- VS Code の HTML：`.vscode/settings.json` に `"html.customData": ["./node_modules/letforge/dist/editor/vscode.json"]` と書きます。
- JetBrains：設定は要りません。

## 入口の一覧

| 入口 | 内容 |
| --- | --- |
| `letforge/react` | React の部品、`LetforgeProvider`、`useLetforge`、`Icon`、`Motion` など |
| `letforge/icons` | アイコン（React） |
| `letforge/animations` | 読み込み中などの CSS アニメーション（React） |
| `letforge/elements` | Web Components、`startLetforge`、`renderAnimation` |
| `letforge/motion` | 要素を動かす `animate` と緩急。フレームワークは問わない |
| `letforge/sound` | 効果音 |
| `letforge/inspector` | [画面の校正パネル](../packages/cli/README.md#画面の校正パネル)。開発中だけ読み込む |
| `letforge/styles.css` | トークンと、React の部品の見た目 |
| `letforge/tokens.css` | トークンだけ。Web Components で使う |
| `letforge/base.css` | 素の HTML に既定の書体と大きさを付ける（任意） |

使わない部品とアイコンは、Vite などのビルドで取り除かれます。CSS は全部品で 1 つです（gzip 後で約 23 kB）。

## 見た目を変える

次の順に検討してください。

1. props（`variant`、`size` など）
2. トークンの上書き。自分の CSS に書く
3. 部品を包む、自分の部品を作る
4. 部品を取り出して編集する

```css
:root { --tl-accent: #0b5fff; }
```

部品の CSS は `@layer trellislet` に入っているので、レイヤーの外に書いた CSS が必ず勝ちます。Tailwind CSS と使うときは [レイヤーの順番](cli.md#tailwind-css-やリセット-css-と一緒に使う)を決めてください。

### 部品を取り出す

```sh
npx letforge eject card
```

`src/letforge/Card.tsx` と `Card.module.css` ができます。使う場所の読み込み先を、このファイルに変えてください。

- 取り出した部品は自分のファイルです。**以後の改善は届きません。**
- テーマや、音・アイコンの設定は、パッケージの `LetforgeProvider` に従います。
- 取り出したファイルは `letforge/internal/…` を読み込みます。ここは互換性の約束の外なので、更新したら型検査をしてください。自分のコードでは使わないでください。
- React 版だけで使えます。

## 更新する

GitHub を使っているなら、[更新の PR を自動で受け取れます](update.md)。手で更新するときは、次を実行します。

```sh
npx https://nagatani.github.io/Letforge/letforge.tgz update    # package.json の URL を新しくする
npm install
```

- URL で入れているので、`npm update` と Dependabot では新しくなりません。
- `npx letforge update` は、入れてある版の CLI が動くので、新しい版にはなりません。上の URL で実行してください。
- 「この CLI は…」「…を指しています」と出て変わらないときは、[npx が古い版を使っています](cli.md#npx-が古い版を使い続ける)。

変わった点は[変更履歴](../CHANGELOG.md)で確かめられます。

## 更新の約束

`1.0.0` を出すまでは、マイナー版（0.**22**.0）でも、古い書き方をなくすことがあります。変更履歴の「確かめること」を見てください。`1.0.0` からは、[セマンティック バージョニング](https://semver.org/lang/ja/)に従います。

| 上がる番号 | 起きること | 利用者がすること |
| --- | --- | --- |
| 1.2.**3** | 不具合の修正 | なし |
| 1.**2**.0 | 部品や指定の追加、見た目の小さな改善 | なし |
| **2**.0.0 | 古い書き方がなくなる | 変更履歴の手順に従う |

- 名前や指定をなくすときは、先に `@deprecated` を付けて新しい書き方を示し、次のメジャー版までは両方を使えるようにします。
- 廃止予定のものを使っていると、`letforge update` と `letforge check` が、場所と代わりの書き方を示します。名前を替えるだけで済むものは、`letforge check --fix` で直せます。
- 約束の対象は、[入口の一覧](#入口の一覧)にある名前・props・属性・イベントと、`--tl-` で始まるトークンです。HTML の構造、`tl-` で始まるクラス名、`letforge/internal/…` は含みません。

### 部品の成熟度

`letforge list` とショーケースで、安定していない部品に印が付きます。

| 成熟度 | 意味 |
| --- | --- |
| 試験中 | 使えるが、props や見た目を、マイナー版でも変えることがある |
| 安定（印なし） | 3 形式があり、操作のテストとアクセシビリティの自動検査を通っている。上の約束の対象になる |
| 廃止予定 | 代わりがある。次のメジャー版でなくなる |

### 1.0.0 にする条件

次がすべてそろったら、`1.0.0` を出します。

- 入力・重ねて出す面・表の部品を、VoiceOver と NVDA で確かめ、問題が残っていない（[確かめ方](https://github.com/Nagatani/Trellislet/blob/main/docs/accessibility-check.md)）
- 直近のマイナー版 2 つで、安定した部品の名前・props・イベントをなくしていない
- 廃止予定のものが残っていない

公開している名前が減ると、テスト（`packages/cli/tests/api.txt`）が失敗します。

## コピーから切り替える

`letforge add` で入れたプロジェクトは、**自分のコードを書き換えずに**切り替えられます。

1. `letforge update` で最新にし、コミットする。
2. [最初に示した URL](#パッケージとして使う) で `npm install` を実行する（`devDependencies` ではなく `dependencies` に入れる）。
3. 次を実行する。

```sh
npx letforge migrate --dry-run   # 何が起きるかを確かめる
npx letforge migrate
```

`src/letforge/` の中身が、パッケージを読み込むだけの数ファイルに置き換わります。`./letforge` からの `import` は、そのまま動きます。

- **編集した部品は、変更を残したまま**自分のファイルになります（`react-modules` 形式のとき）。
- `tokens.css` など共通のファイルを編集していると、止まってファイル名を表示します。トークンの上書きを自分の CSS に移してから、もう一度実行してください。
- `react-modules` 形式からの切り替えでは、部品の CSS がレイヤーに入ります。`* { margin: 0 }` のようなリセットがあると部品が崩れるので、レイヤーに入れてください。
- 音に対応した部品は、すべて鳴るようになります。
- `--single-preset` の絞り込みはなくなり、音のデータと CSS は大きくなります。

## 注意すること

- `letforge check` と `letforge guide` は、コピーしたときと同じように使えます（`npx letforge check`）。`letforge.json` は要りません。検査の設定を変えるときだけ、`preset` と `check` を書いて作ります。
- `letforge add --templates list` は、`letforge/react` から読み込む形で[画面のひな形](../packages/cli/README.md#画面のひな形から始める)を置きます。
- `--format react-modules` などのコピーと、同じアプリで混ぜないでください。テーマと音の設定が 2 つになります。
- CLI の版をそろえる目的で `devDependencies` に入れた場合は、コピーで使うプロジェクトとして動きます。
