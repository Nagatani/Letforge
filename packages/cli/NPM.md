# letforge

UI、アイコン、効果音が連動するデザインシステムです。プリセットを 1 つ選ぶと、画面の見た目・アイコンの描き方・操作音がまとめて切り替わります。

```sh
npm install https://github.com/Nagatani/Letforge/releases/download/v0.27.0/letforge-0.27.0.tgz
```

## React（19 以上）

```tsx
import 'letforge/styles.css';
import { Button, Icon, LetforgeProvider } from 'letforge/react';
import { TrashIcon } from 'letforge/icons';
import { sounds } from 'letforge/sound'; // 音を鳴らすときだけ

<LetforgeProvider initial={{ preset: 'soft' }} engine={sounds}>
  <Button variant="danger" leadingIcon={<Icon of={TrashIcon} />}>削除</Button>
</LetforgeProvider>
```

## Web Components

```ts
import 'letforge/tokens.css';
import { startLetforge } from 'letforge/elements';

startLetforge({ initial: { preset: 'soft' } });
```

```html
<tl-button variant="danger">削除</tl-button>
```

## 見た目を変える

プリセットは `minimal`、`soft`、`brutal`、`formal`、`classic`、`cyber`、`wa`、`showa` の 8 つです。色や余白は、CSS 変数で上書きできます。

```css
:root { --tl-accent: #0b5fff; }
```

中身を変えたい部品だけ、自分のファイルとして取り出せます。

```sh
npx letforge eject card
```

## 更新する

npm には公開していないので、`npm update` では新しい版になりません。次のどちらかを使います。

```sh
npx letforge automate    # 新しい版が出たら PR を作る、GitHub Actions の設定を置く
npx https://nagatani.github.io/Letforge/letforge.tgz update    # いま手で更新する（このあと npm install）
```

## 画面を確かめる

```sh
npx letforge check                      # デザインの規則に沿っているか調べる
npx letforge guide --write AGENTS.md    # 規則と部品の使い分けを、AI に渡す指示書にする
npx letforge add --templates list,form  # 画面のひな形を置く
```

## 詳しい説明

- [パッケージの使い方と、更新の約束](https://github.com/Nagatani/Letforge/blob/main/docs/package.md)・[更新を受け取る](https://github.com/Nagatani/Letforge/blob/main/docs/update.md)
- [部品を試す](https://nagatani.github.io/Trellislet/)・[アイコンを探す](https://nagatani.github.io/Glyphlet/)・[統合ハブ](https://nagatani.github.io/Letforge/)
- [変更履歴](https://github.com/Nagatani/Letforge/blob/main/CHANGELOG.md)

依存なしで、必要なファイルだけをコピーする使い方もできます（[CLI の説明](https://github.com/Nagatani/Letforge/blob/main/packages/cli/README.md)）。

MIT License
