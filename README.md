# Letforge

UI、アイコン、効果音が連動するデザインシステム環境です。プリセットを 1 つ選ぶと、画面の見た目・アイコンの描き方・操作音がまとめて切り替わります。

**[統合ハブを開く](https://nagatani.github.io/Letforge/)**

| 役割 | ライブラリ | 内容 |
| --- | --- | --- |
| UI | [Trellislet](https://github.com/Nagatani/Trellislet) | 60 種の部品を React と Web Components で（8 テーマ） |
| アイコン | [Glyphlet](https://github.com/Nagatani/Glyphlet) | SVG アイコン 298 種 × 8 種の描き方、イラスト 34 種、CSS アニメーション 22 種、動きのプリセット 45 種 |
| 効果音 | [Plucklet](https://github.com/Nagatani/Plucklet) | Web Audio API で合成する 86 音 × 10 テーマ |

| プリセット | UI | アイコン | 効果音 |
| --- | --- | --- | --- |
| `minimal` | 細い罫線、墨色 | Outline | Modern |
| `soft` | 大きな丸み、青緑 | Duotone | Organic |
| `brutal` | 角なし、太い枠、朱色 | Retro（ドット絵） | Retro 8-bit |
| `formal` | 紺と罫線、業務画面向け | Outline（細線） | Felt |
| `classic` | 明朝体と生成り、書類向け | Organic（太い筆の線） | Mechanical |
| `cyber` | 直角とネオン | Cyberpunk（直線と切り欠き） | Cyberpunk |
| `wa` | 和紙と松葉色、明朝体の見出し | Wa（切り絵と家紋） | Wa |
| `showa` | 丸ゴシックと焦げ茶の太枠 | Showa（看板の影付き文字） | Vintage |

アイコンの描き方は `outline`、`duotone`、`modern`、`organic`、`retro`、`cyberpunk`、`wa`、`showa` の 8 種です。プリセットとは別に選べ、部品の中の矢印やチェックも一緒に変わります。`retro` は 16px の倍数にそろえて、ドットがにじまないようにします。

## 自分のプロジェクトで使う

どのライブラリをどう入れるか迷ったら、[ドキュメント](docs/README.md)から選べます。

入れ方は 2 つあります。

- **必要な部品だけをコピーする**（下のコマンド）。ファイルを自由に編集できます。
- **[パッケージとして使う](docs/package.md)**。`npm install` して `import` するだけで、手元にファイルを持ちません。

どちらでも、`letforge automate` を実行しておくと、新しい版が出たときに[更新の PR が自動で届きます](docs/update.md)。

コピーする場合は、次のように実行します。実行時の依存は増えません（React 版に必要なのは React 19 だけ）。

```sh
npx https://github.com/Nagatani/Letforge/releases/download/v0.25.0/letforge-0.25.0.tgz add button modal toast --with-sound --with-icons
```

`--format` で React + CSS Modules、React + `@layer`、Web Components から選べます。どの形式でも、すべての部品が使えます。
使い方は [CLI の説明](packages/cli/README.md) に、つまずきやすい点と直し方は [CLI の注意事項](docs/cli.md) に、コマンドの組み立ては [コマンドビルダー](https://nagatani.github.io/Letforge/#/builder) にあります。

画面を一から作らずに、ログイン・一覧・詳細・入力・設定・ダッシュボードの[ひな形](packages/cli/README.md#画面のひな形から始める)から始めることもできます。部品選びに迷ったら[使い分けガイド](https://nagatani.github.io/Trellislet/#/guide)を見てください。

```sh
npx https://nagatani.github.io/Letforge/letforge.tgz add --templates list,form
```

あとから `update` で新しい版にし、`remove` で外せます。自分で編集したファイルも、変更を残したまま更新します。`status` で、いまの版と編集したファイルを確かめられます。

画面を作ったあとは、`check` でデザインの規則に沿っているかを確かめられます。`guide` は、同じ規則を AI に渡す指示書にします（[詳しい説明](packages/cli/README.md#デザインの規則を確かめる)）。

```sh
npx https://nagatani.github.io/Letforge/letforge.tgz check
npx https://nagatani.github.io/Letforge/letforge.tgz guide --write AGENTS.md
```

`add --with-inspector` で入る校正パネルは、押せる範囲や実際のコントラストを、開発中の画面の上で確かめます。基準は WCAG・Apple・Google から選べます。

## 音とアイコンの連動

```tsx
import { Button, LetforgeProvider, Switch, useLetforge, useToast } from './letforge';

<LetforgeProvider initial={{ preset: 'soft' }} storageKey="theme">…</LetforgeProvider>

<Button variant="danger" sound="trash">削除</Button>   {/* 音を変える */}
<Switch label="通知" sound={false} />                   {/* 無音にする */}

const { setPreset, update, toggleMute, play } = useLetforge();
setPreset('brutal');                       // UI・アイコン・音・動きをまとめて切り替える
update({ sound: 'cyberpunk', volume: 0.5 }); // 音だけを上書きする
update({ motion: 'soft' });                 // 出入りの動きだけを変える（'none' で止める）
update({ textSize: 'lg' });                 // 文字の大きさ（sm / md / lg / xl）。部品の高さも変わる
update({ density: 'auto' });                // 指で操作する端末では、押せる範囲を 48px 以上にする
```

- 押す、切り替える、開閉する、通知を出す、といった操作に、意味に合う音が付きます。
- 音色は `modern`、`organic`、`retro`、`cyberpunk`、`felt`（弱音のピアノ）、`mechanical`（タイプライターと小さなベル）、`wa`（琴や拍子木）、`crystal`（グラスと風鈴）、`vintage`（黒電話と昭和の家電）、`dream`（丸いシンセ）の 10 種です。`crystal` と `dream` はプリセットには入っておらず、`update({ sound: 'dream' })` のように選びます。
- モーダル・ドロワー・通知・メニューなどは、テーマに合った動きで出入りします。`soft` は弾み、`brutal` はこま送り、`wa` は霞のように現れます。モーダルを開閉する音と、通知を閉じる音も、動きに合わせて変わります。OS の「視差効果を減らす」設定では動きません。
- 自分の要素には、`--with-motion` で入る `Motion` と `Presence` に `sound` を付けると、拍の合う音が鳴ります。
- 同時に起きた音は、もっとも大事な 1 つだけが鳴ります。
- ブラウザの制限により、最初のクリックやキー入力までは音が鳴りません。

## このリポジトリを動かす

Node.js 24.15 以上と pnpm が必要です。

```sh
git clone --recurse-submodules https://github.com/Nagatani/Letforge.git
cd Letforge
pnpm install
pnpm dev
```

```
packages/plucklet  packages/glyphlet  packages/trellislet   元のリポジトリ（git submodule）
packages/kit       3 つを連動させるレイヤー
packages/cli       別プロジェクトへコピーする CLI と、npm パッケージの組み立て
apps/hub           統合ハブ
```

設計は [DESIGN.md](DESIGN.md)、開発とサブモジュールへの PR の手順は [CONTRIBUTING.md](CONTRIBUTING.md) にあります。

## ライセンス

[MIT](LICENSE)
