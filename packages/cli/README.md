# letforge CLI

UI（Trellislet）、アイコン（Glyphlet）、効果音（Plucklet）を、必要な分だけ自分のプロジェクトへコピーします。
コピーしたファイルは自由に編集でき、実行時の依存は増えません（React 版に必要なのは React 19 だけ）。

Node.js 22 以上で動きます。

```sh
npx https://github.com/Nagatani/Letforge/releases/download/v0.28.0/letforge-0.28.0.tgz add button modal --with-sound --with-icons
```

コマンドは [コマンドビルダー](https://nagatani.github.io/Letforge/#/builder) でも組み立てられます。
以下では、上の `npx <URL>` を `letforge` と書きます。Letforge のリポジトリの中では `pnpm letforge` です。

> **使う前に [注意事項と困ったとき](https://github.com/Nagatani/Letforge/blob/main/docs/cli.md) を読んでください。** 特に次の 4 つは、気づきにくいところです。
>
> - `package.json` のあるフォルダで実行します。
> - コピーしたファイルは、Prettier などの整形の対象から外します。整形すると「編集済み」になり、更新できなくなります。
> - `--with-sound` と `--with-icons` は、同じコマンドに書いた部品にだけ付きます（React 版）。
> - npx は、一度取得した `letforge.tgz` を使い続けます。版の付いた URL を使うか、`letforge --version` で確かめてください。

## コマンド

| コマンド | 内容 |
| --- | --- |
| `letforge init` | `theme/`（`tokens.css`、`base.css`）と、テーマを切り替える Provider などの共通ファイルを置く |
| `letforge add <部品...>` | 部品をコピーする。`init` がまだなら一緒に行う |
| `letforge update` | 導入済みのすべてのファイルを、この CLI の版に更新する |
| `letforge automate` | 新しい版が出たら更新の PR を作る、GitHub Actions の設定を置く（[説明](https://github.com/Nagatani/Letforge/blob/main/docs/update.md)） |
| `letforge remove <部品...>` | 部品を外し、使わなくなったファイルを消す（`--icons` `--animations` `--sound` `--motion` `--inspector` も外せる） |
| `letforge status` | 導入済みの版と内容、編集したファイルを表示する（`--json`） |
| `letforge list [components \| icons \| sounds \| animations \| motions \| templates \| rules]` | 一覧を表示する（`--wc` で WC の props・イベント・スロット・CSS 変数、`--json` で JSON） |
| `letforge show <部品...>` | 部品の props・イベント・見本・使い分けを表示する（`--react` `--wc` `--json`） |
| `letforge check [パス...]` | 自分の画面が、デザインの規則に沿っているか調べる（`--strict`、`--fix`、`--baseline`、`--format`） |
| `letforge guide [--write <ファイル>]` | 規則と部品の使い分けを、AI や人に渡す指示書として出力する。`--checklist` で、人が確かめるアクセシビリティの項目を出力する |
| `letforge mcp` | AI の道具に、部品の説明と検査を渡す MCP サーバーを動かす（[説明](#ai-に規則を伝える)） |
| `letforge tokens [--write <フォルダ>]` | 色や寸法を、Figma などで読める JSON にする（[説明](#色や寸法を-json-で書き出す)） |
| `letforge eject <部品...>` | パッケージの部品を、自分のファイルとして取り出す（[説明](https://github.com/Nagatani/Letforge/blob/main/docs/package.md#部品を取り出す)） |
| `letforge migrate` | コピーで使っているプロジェクトを、パッケージに切り替える（[説明](https://github.com/Nagatani/Letforge/blob/main/docs/package.md#コピーから切り替える)） |
| `letforge --version` | CLI の版を表示する |

### `add` の指定

| 指定 | 内容 |
| --- | --- |
| `--format react-modules` | React + CSS Modules（既定） |
| `--format react-layer` | React + `@layer` の素の CSS |
| `--format wc` | Web Components |
| `--with-sound` | 効果音をコピーし、部品の操作に配線する |
| `--with-icons` | 関連するアイコンをコピーし、部品に組み込む |
| `--icons trash,bell` | アイコンを名前で追加する |
| `--animations loader-ring,typing` | CSS アニメーションの絵を名前で追加する |
| `--with-motion` | 要素を動かすプリセット（45 種）と、React では `Motion` `Presence` をコピーする。`--with-sound` と一緒なら、動きに合う音も付けられる |
| `--with-inspector` | 画面の校正パネルをコピーする（開発中だけ読み込む） |
| `--templates list,form` | 画面のひな形と、それが使う部品をコピーする（React のみ） |
| `--all` | すべての部品をコピーする |

### `init`・`add`・`update` に共通の指定

`update` では、`--format` と `--dir` は使えません。

| 指定 | 内容 |
| --- | --- |
| `--dir <フォルダ>` | 書き出し先（既定は `src/letforge`） |
| `--preset minimal \| soft \| brutal \| formal \| classic \| cyber \| wa \| showa` | 最初のテーマ |
| `--theme <コード>` | [自分で作ったテーマ](#自分のテーマを作る)を使う。`none` で元のテーマに戻す |
| `--single-preset` | 指定プリセットの色と形・アイコンセット・効果音テーマだけを含める（テーマ切り替えを使わない固定運用向け） |
| `--storage-key <名前>` | 選んだテーマを、この名前でブラウザに保存する |
| `--use-client` | `'use client'` を付ける。Next.js などでは、指定しなくても付く（React のみ） |
| `--force` | 編集済みのファイルも上書きする。`add` では、そのコマンドに書いたものだけ |
| `--conflict` | `update` だけ。同じ場所を自分と新しい版の両方で変えたファイルに、両方の内容を印付きで書き込む |
| `--summary <ファイル>` | `update` だけ。新しい版でファイルが変わるとき、変更点と残したファイルを Markdown で書き出す |
| `--allow-older` | 新しい版で作られたプロジェクトでも、止まらずに書き戻す |
| `--dry-run` | 書き込まずに、対象のファイルを表示する |
| `--cwd <フォルダ>` | 対象のプロジェクト |

## 使い方

### React

```tsx
// main.tsx
import './letforge/theme/tokens.css';
import { LetforgeProvider } from './letforge';

<LetforgeProvider initial={{ preset: 'soft' }} storageKey="theme">
  <App />
</LetforgeProvider>
```

```tsx
import { Button, Icon, TrashIcon, useLetforge } from './letforge';

function DeleteButton() {
  const { setPreset, toggleMute } = useLetforge();
  return <Button variant="danger" sound="trash" leadingIcon={<Icon of={TrashIcon} />}>削除</Button>;
}
```

`theme/base.css` も読み込むと、`body` や `h1`〜`h6` などの素の HTML に、テーマに合った既定の書体と大きさが付きます（任意）。文字の大きさは `update({ textSize: 'lg' })` で変えられ、部品の高さも連動します（`sm` / `md` / `lg` / `xl`）。

### 画面のひな形から始める

```sh
npx https://nagatani.github.io/Letforge/letforge.tgz add --templates list,form
```

`login`（ログイン）、`list`（一覧）、`detail`（詳細）、`form`（入力と確認）、`settings`（設定）、`dashboard`（ダッシュボード）があります。[Trellislet](https://nagatani.github.io/Trellislet/#/templates/list) で、失敗したときなどの状態も含めて試せます。

書き出し先の隣（既定なら `src/screens/`）に置きます。使うときは `ToastProvider` で囲み、見本のデータと処理を props で渡すか、ファイルを直接書き換えてください。

```tsx
<ToastProvider>
  <ListScreen load={fetchMembers} remove={removeMember} restore={restoreMember} />
</ToastProvider>
```

`load` には、描画のたびに作り直さない関数を渡します（コンポーネントの外に置くか、`useCallback` で包む）。

ひな形は、置いた後は自分のファイルです。部品を足しても書き換えません。同じ名前をもう一度指定したときも、`--force` がなければ残します。

### 自分のテーマを作る

[テーマを作る](https://nagatani.github.io/Letforge/#/theme)の画面で、元のテーマとブランドの色を選ぶと、短いコードができます。角丸・書体・アイコン・効果音も一緒に選べます。

```sh
letforge init --theme 1.soft.3366cc
letforge add button --theme 1.soft.3366cc.large.serif.duotone.felt
```

- 背景と見分けにくい色は、色味を保ったまま、基準に届く一番近い明るさに変わります。明暗と高コントラストの両方で、文字の読みやすさの基準を満たします。
- React では、`index.ts` にある `themeSettings` を `<LetforgeProvider initial={themeSettings}>` に渡します。アイコンと効果音も、選んだものになります。
- コードは `letforge.json` に残り、`letforge update` をしても同じテーマになります。`--theme none` で元のテーマに戻ります。
- テーマを切り替えられるアプリでは、元にしたテーマを選んでいるときだけ効きます。
- パッケージで使うときは、`letforge tokens --format css --theme <コード> --write src/theme` で `brand.css` を書き出し、Letforge の CSS のあとに読み込みます。

### 押せる範囲をタッチ向けに広げる

`update({ density: 'touch' })` で、部品の押せる範囲が 48px 以上になります。`'auto'` は、指で操作する端末だけ広げます。最初から使うなら `initial={{ preset: 'soft', density: 'auto' }}` です。HTML に直接書くなら `data-density` です（[Trellislet の README](https://github.com/Nagatani/Trellislet#タッチ向けの寸法)）。

`update({ contrast: 'more' })` で、テーマの色味を保ったまま、文字と線が濃くなります。`'auto'` は、OS でコントラストを上げている人にだけ効きます。HTML に直接書くなら `data-contrast` です（[説明](https://github.com/Nagatani/Trellislet#見やすさの設定)）。

### モーダルや通知の動き

モーダル・ドロワー・通知・メニューなどは、テーマに合った動きで出入りします。オプションは要りません。`update({ motion: 'soft' })` で動きだけを変え、`update({ motion: 'none' })` で止められます。HTML に直接書くなら `data-motion` です。長さや距離はトークンで調整できます（[Trellislet の README](https://github.com/Nagatani/Trellislet#動き)）。

### 要素に動きを付ける

`--with-motion` を付けると、登場や退場の動きを加えられます。緩急は[カタログ](https://nagatani.github.io/Glyphlet/)の「動き」で試せます。

```tsx
import { animate, LoaderRingAnimation, Presence, spring } from './letforge';

<Presence show={open} enter="fade-up" exit="fade-out-down">…</Presence>
<LoaderRingAnimation size={18} />

animate(badge, 'zoom-in', { easing: spring({ bounce: 0.5 }) });
```

`--with-sound` も付けると、着地や跳ね返りの拍に合う音を鳴らせます。`sound` を書いたときだけ鳴り、くり返しの動きには音がありません。

```tsx
<Presence show={open} enter="pop-in" exit="pop-out" sound>…</Presence>
<Motion preset="tada" sound>…</Motion>

const { ref, play } = useMotion();
play('shake', { sound: true });     // 動きに合う音
play('shake', { sound: 'error' });  // 音を選ぶ
```

Web Components 版では `animate()` と `renderAnimation()` を使い、音も鳴らすときは `animateWithSound(card, 'pop-in')` を使います。指定の一覧は [Glyphlet の README](https://github.com/Nagatani/Glyphlet#動きのプリセット) にあります。

### Web Components

```ts
import './letforge/theme/tokens.css';
import { letforge } from './letforge'; // 読み込むだけで、音とアイコンが付く

letforge.setPreset('brutal');
```

```html
<tl-button variant="danger" data-sound="trash">削除</tl-button>
<tl-button data-sound="none">無音</tl-button>
<tl-select label="言語" name="lang">
  <option value="ja">日本語</option>
  <option value="en">English</option>
</tl-select>
```

React 版と同じ部品がすべて使えます。一覧や表のデータは、属性に JSON で書くか、プロパティに配列を代入します。

各部品の props・カスタムイベント・スロット・公開 CSS 変数は `letforge list components --wc`（機械可読な一覧は `--json`）で確認できます。

#### エディタの補完と型

`add` は、入れた部品の分の補完データと型を `editor/` に置きます。

- **React 19・Vue・Svelte の型**：`package.json` にあるフレームワークの分だけを置きます。読み込まなくても、`<tl-button variant="huge">` のような誤りが見つかります。React と Svelte では、イベントを `ontl-change={…}` と書きます。
- **VS Code**：`.vscode/settings.json` に `"html.customData": ["./src/letforge/editor/vscode.json"]` と書くと、HTML で属性と値の候補が出ます。
- **JetBrains**：`package.json` に `"web-types": "./src/letforge/editor/web-types.json"` と書きます。
- `custom-elements.json` は、[Custom Elements Manifest](https://github.com/webcomponents/custom-elements-manifest) の形式です。Storybook などの道具に渡せます。

#### TypeScript の型インポートとイベント

```ts
import type { TlSlider } from './letforge/web-components/tl-slider';
import type { TlAlert } from './letforge/web-components/tl-alert';

const slider = document.querySelector<TlSlider>('tl-slider');
slider?.addEventListener('tl-input', (e) => {
  console.log((e as CustomEvent<{ value: number }>).detail.value);
});
```

- 値入力系（`tl-input` / `tl-slider` / `tl-select` / `tl-tabs` 等）は `tl-input` や `tl-change` で `detail.value` を返します。
- 真偽値系（`tl-switch` / `tl-checkbox`）は `tl-change` で `detail.checked` を返します。
- 閉じられる部品（`tl-alert` / `tl-modal` / `tl-drawer`）は `tl-close` を発火し、`preventDefault()` で閉じ操作を取り消せます。
- `tl-slider` は縦スクロール中の誤操作を防ぐため標準で `touch-action: pan-y;` を持ちます。さらに `thumb-only-touch` 属性を付けると、つまみ付近以外へのタッチでは値を動かしません。

#### 余白などの見た目調整

トークン（`--tl-space-*` など）をページや要素単位で上書きすると、テーマを崩さずモバイル向けに余白を詰められます。

```css
tl-card {
  --tl-space-5: 0.875rem;
}
```

どの部品がどの `--tl-*` 変数を使っているかは `letforge list components --wc` で確認できます。

TypeScript と CSS を扱えるバンドラー（Vite など）が必要です。CSS Modules 版では `vite/client` の型を有効にしてください。

## デザインの規則を確かめる

```sh
letforge check            # プロジェクト全体
letforge check src/pages  # 一部だけ
```

```
src/App.tsx
  7:7  必須  <IconButton> に読み上げ用の名前がありません。  [icon-button-label]
      → label="削除" のように、操作の名前を付けてください。
src/app.css
  5:3  推奨  padding に余白を直接書いています：8px 16px  [raw-space]
      → 同じ大きさは var(--tl-space-2) var(--tl-space-4) です。
```

CSS（Sass を含む）、JSX、HTML、Vue、Svelte、Astro のファイルを読みます。コピーした部品そのもの、`node_modules`、`dist`、テストなどは調べません。

- **必須**は、使えない人が出るか、指定が効かないものです。1 つでもあれば終了コードが 1 になります。
- **推奨**は、テーマを変えたときなどに見た目が崩れるものです。`--strict` を付けると、推奨だけでも 1 になります。
- 指定の誤りや、調べるファイルが 1 つもないときは 2 になります。
- 規則の一覧は `letforge list rules` で見られます。
- トークンの色を上書きしたときは、最初のテーマと、上書きで名指ししたテーマのコントラストを、明暗それぞれで計算します。

ソースコードから分かることだけを調べます。表示しないと分からないことは、次の校正パネルで確かめてください。どちらも、指摘がなくても、WCAG などへの準拠を保証するものではありません。

### 自動で直す

```sh
letforge check --fix --dry-run   # 直す内容を差分で見る
letforge check --fix
```

直すのは、最初のテーマと既定の設定で**画面の結果が変わらないもの**だけです。トークンと同じ大きさの直書き（`8px` → `var(--tl-space-2)`）と、廃止予定の名前が対象です。JSX の `style` と色は、役割を人が選ぶ必要があるので直しません。

`--near` を付けると、近い大きさにも置き換えます（`13px` → `var(--tl-space-3)`）。見た目が少し変わるので、画面を確かめてください。

### 既存のプロジェクトに入れる

```sh
letforge check --baseline
```

今ある指摘を `letforge-baseline.json` に記録します。コミットすると、次からは**新しく増えた指摘だけ**を知らせます。直し終えたら、もう一度実行して記録を減らします。同じ行の内容を書き換えると、新しい指摘とみなします。

### 画面の校正パネル

`letforge add --with-inspector` でコピーし、アプリの入口で、開発中だけ読み込みます。公開用のビルドには含まれません。

```ts
if (import.meta.env.DEV) {
  void import('./letforge/guidelines/inspector').then(({ startInspector }) => startInspector());
}
```

画面の右下に、押せる範囲・文字のコントラスト・部品の名前・見出しの階層・主なボタンの数・横へのはみ出しの結果が出ます。押せる範囲の基準は WCAG（24px）・Apple（44pt）・Google（48dp）から選べます。例外は、要素に `data-letforge-ignore="<規則>: <理由>"` を付けます。

### 例外を認める

直前の行（または同じ行）に、理由と一緒にコメントします。理由がないと効きません。ファイル全体なら `letforge-ignore-file` です。

```css
/* letforge-ignore raw-color: 印刷会社の指定色 */
color: #e60012;
```

プロジェクト全体の設定は `letforge.json` に書きます。

```json
{
  "check": {
    "ignore": ["src/legacy"],
    "off": { "raw-duration": "動きの長さは演出の担当が決めるため" },
    "modes": ["light"],
    "terms": { "会員": ["ユーザー", "メンバー"], "お問い合わせ": ["問い合わせ"] }
  }
}
```

- `modes`：明るい表示か暗い表示の片方しか使わないときに指定します。
- `terms`：使う言葉と、代わりに書いてしまいやすい言葉です。画面に出る文字（タグの中と、`label` や `title` など）に使わない言葉があると、`term` の規則で知らせます。`letforge guide` の指示書にも載ります。

### CI で確かめる

```yaml
- run: npx --yes https://nagatani.github.io/Letforge/letforge.tgz check --format github
```

`--format github` を付けると、PR の該当する行に指摘が出ます。GitHub が 1 回の実行で行に出すのは、必須と推奨でそれぞれ 10 件までです。残りは実行の記録で見てください。Code scanning などに渡すときは `--format sarif` です。

`letforge.tgz` は、いつも最新版を指します。バージョンの付いた URL は次の版が出ると使えなくなるので、CI にはこちらを使ってください。手元の npx は、一度取得した `letforge.tgz` を取り直しません。手元では版の付いた URL を使うか、[キャッシュを消して](https://github.com/Nagatani/Letforge/blob/main/docs/cli.md#npx-が古い版を使い続ける)ください。

### エディタに出す

VS Code なら、`.vscode/tasks.json` に次を書き、「タスクの実行」から選びます。「問題」の一覧に出て、押すと該当する行に移ります。

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "letforge check",
      "type": "shell",
      "command": "npx --yes https://nagatani.github.io/Letforge/letforge.tgz check --format compact",
      "problemMatcher": {
        "owner": "letforge",
        "fileLocation": ["relative", "${workspaceFolder}"],
        "pattern": { "regexp": "^(.+?):(\\d+):(\\d+): (error|warning): (.+) \\[([\\w-]+)\\]$", "file": 1, "line": 2, "column": 3, "severity": 4, "message": 5, "code": 6 }
      }
    }
  ]
}
```

### 色や寸法を JSON で書き出す

デザインの道具や、CSS を使わないアプリに、同じ色と寸法を渡せます。

```sh
letforge tokens --write design-tokens
letforge tokens --write figma-tokens --format figma
```

- `dtcg`（既定）：[Design Tokens の標準形式 2025.10](https://www.designtokens.org/tr/2025.10/format/) です。テーマと明暗ごとのファイルと、それらを切り替える `letforge.resolver.json` を書き込みます。
- `figma`：Figma が読み込める値だけにします。寸法は px、時間は秒、書体は先頭の 1 つになります。影と緩急は入りません。
- プロジェクトの中で実行すると、置いてある `tokens.css` を使います。ほかの CSS で上書きした色は入りません。
- `calc()` と文字の倍率は、既定の大きさ（1rem = 16px）で計算した値になります。標準の形式で表せない値（`em`、`filter`、`steps()` など）は、`$extensions` の `cssOnly` に CSS のまま残します。

Figma には、Variables の画面にファイルを読み込ませます。ファイルごとに、モードが 1 つできます（[Figma の説明](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables)。有料プランが必要）。Figma の公開された条件に合わせて作っていますが、実際の読み込みはまだ確かめていません。

### AI に規則を伝える

```sh
letforge guide --write AGENTS.md   # Claude Code なら CLAUDE.md
```

規則、トークン、導入済みの部品の使い分けを書き込みます。書き換えるのは印で囲んだ範囲だけで、ほかの文章には触れません。部品を足したら、もう一度実行してください。

検査では分からないことは、人が確かめます。WCAG 2.2 のレベル A・AA に沿ったチェックリストを出せます。検査に通り、項目をすべて確かめても、準拠を保証するものではありません。[達成基準ごとの受け持ち](https://github.com/Nagatani/Trellislet/blob/main/docs/wcag.md)も参照してください。

```sh
letforge guide --checklist > accessibility.md
```

部品の細かい使い方は、使う部品の分だけを読ませます。

```sh
letforge show select text-input   # props・イベント・見本・使い分け。--json もある
```

MCP に対応した道具（Claude Code、Cursor、VS Code など）には、同じ内容と `check` を渡せます。ファイルは変えません。

```json
{
  "mcpServers": {
    "letforge": { "command": "npx", "args": ["-y", "https://nagatani.github.io/Letforge/letforge.tgz", "mcp"] }
  }
}
```

ネットワークだけで読む AI には、[llms.txt](https://nagatani.github.io/Letforge/llms.txt) と、部品ごとの Markdown があります。

どれも同じデータから作るので、内容は一致します。6 部品ほどの画面を 1 つ作るときに読む量は、次のとおりです（文字数）。

| 画面 | 2 つの README | 部品のソース | `show` |
| --- | --- | --- | --- |
| 入力フォーム（6 部品） | 30,800 | 18,500 | 7,600 |
| 検索できる一覧（5 部品） | 30,800 | 28,400 | 8,700 |
| 設定画面（6 部品） | 30,800 | 24,500 | 7,900 |

## 覚えておくこと

- 導入した内容は `letforge.json` に記録されます。コミットしてください。
- **編集したファイルは上書きされません。** あとから部品を足しても残り、`letforge update` は[変更を残したまま新しくします](https://github.com/Nagatani/Letforge/blob/main/docs/cli.md#編集したファイルは変更を残して更新する)。自分の変更を捨てて取り込み直すときは、`letforge add button --force` のように部品を名指しします。すべてなら `letforge update --force` です。
- 1 つのプロジェクトで形式は混ぜられません。
- `--with-sound` は、テーマ間で音量を揃えた効果音エンジンを丸ごとコピーします（86 音 × 10 テーマ）。
- テーマを 1 つに固定して使う場合は `--single-preset` を付けると、不要なアイコンセットと効果音テーマ、`tokens.css` のほかのテーマの色と形を除外できます（`tokens.css` は約 36 kB から約 13 kB になります）。例として `wc` + `--with-sound` + `--with-icons` + `--preset soft`（7 部品）の Vite minify 出力では、約 216 kB（gzip 約 60 kB）から約 90 kB（gzip 約 26 kB）まで小さくなります。
  - 実行時にほかのプリセットや効果音テーマへ切り替えないでください（`setPreset()` や `update({ sound })` など）。含まれていない音を鳴らそうとして例外になります。`data-theme` でほかのテーマを指定しても、見た目は変わりません。`data-mode` と `data-motion` は、これまでどおり選べます。設定をブラウザーに保存している場合は、以前のプリセットが復元されないよう `storageKey` も変えてください。
  - あとからプリセットを変えるときは `letforge add <部品> --preset <名前>` を実行します。React 版では `LetforgeProvider` の `initial` も同じ名前に変えてください。
  - 使わなくなったアイコンセットや効果音テーマのファイルは、自動では消しません。コマンドの最後に一覧が出るので、自分のコードから読み込んでいなければ削除してください。
  - 切り替えられる構成に戻すときは、`letforge.json` の `singlePreset` を `false` にして `letforge update` を実行します。
