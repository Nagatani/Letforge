# letforge CLI

UI（Trellislet）、アイコン（Glyphlet）、効果音（Plucklet）を、必要な分だけ自分のプロジェクトへコピーします。
コピーしたファイルは自由に編集でき、実行時の依存は増えません（React 版に必要なのは React 19 だけ）。

Node.js 22 以上で動きます。

```sh
npx https://nagatani.github.io/Letforge/letforge-0.10.0.tgz add button modal --with-sound --with-icons
```

コマンドは [コマンドビルダー](https://nagatani.github.io/Letforge/#/builder) でも組み立てられます。
以下では、上の `npx <URL>` を `letforge` と書きます。Letforge のリポジトリの中では `pnpm letforge` です。

## コマンド

| コマンド | 内容 |
| --- | --- |
| `letforge init` | `theme/`（`tokens.css`、`base.css`）と、テーマを切り替える Provider などの共通ファイルを置く |
| `letforge add <部品...>` | 部品をコピーする。`init` がまだなら一緒に行う |
| `letforge list [components \| icons \| sounds]` | 一覧を表示する（`--json` で JSON） |

### `add` の指定

| 指定 | 内容 |
| --- | --- |
| `--format react-modules` | React + CSS Modules（既定） |
| `--format react-layer` | React + `@layer` の素の CSS |
| `--format wc` | Web Components |
| `--with-sound` | 効果音をコピーし、部品の操作に配線する |
| `--with-icons` | 関連するアイコンをコピーし、部品に組み込む |
| `--icons trash,bell` | アイコンを名前で追加する |
| `--all` | すべての部品をコピーする |

### `init` と `add` に共通の指定

| 指定 | 内容 |
| --- | --- |
| `--dir <フォルダ>` | 書き出し先（既定は `src/letforge`） |
| `--preset minimal \| soft \| brutal \| formal \| classic \| cyber \| wa \| showa` | 最初のテーマ |
| `--force` | 編集済みのファイルも上書きする |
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

TypeScript と CSS を扱えるバンドラー（Vite など）が必要です。CSS Modules 版では `vite/client` の型を有効にしてください。

## 覚えておくこと

- 導入した内容は `letforge.json` に記録されます。コミットしてください。
- **編集したファイルは上書きされません。** あとから部品を足しても残ります。取り込み直すときは `--force` を付けます。
- 1 つのプロジェクトで形式は混ぜられません。
- `--with-sound` は、テーマ間で音量を揃えた効果音エンジンを丸ごとコピーします（70 音 × 10 テーマ）。
