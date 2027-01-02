# ドキュメント

やりたいことから、読むものを選んでください。

## どれを使うか

| したいこと | 使うもの | 読むもの |
| --- | --- | --- |
| UI・アイコン・効果音を連動させて使う | Letforge の CLI | [CLI の説明](../packages/cli/README.md) → [CLI の注意事項と困ったとき](cli.md) |
| 同じものを、コピーせずに `import` して使う | `letforge` パッケージ | [パッケージとして使う](package.md) |
| 新しい版を、自動で受け取る | `letforge automate` | [更新を受け取る](update.md) |
| 使い慣れた shadcn の CLI で、部品だけを試す | `npx shadcn add` | [shadcn の CLI で入れる](cli.md#shadcn-の-cli-で入れる) |
| UI 部品だけを使う | Letforge の CLI、または Trellislet | [Trellislet の使い方](https://github.com/Nagatani/Trellislet/blob/main/docs/usage.md) |
| アイコン・イラスト・動きだけを使う | Glyphlet | [Glyphlet の使い方](https://github.com/Nagatani/Glyphlet/blob/main/docs/usage.md) |
| 効果音だけを使う | Plucklet | [Plucklet の使い方](https://github.com/Nagatani/Plucklet/blob/main/docs/usage.md) |

UI 部品だけでも、あとから更新するつもりなら CLI をお勧めします。自分で編集したファイルも、変更を残したまま新しくできます。

## CLI で入れる場合と、フォルダをコピーする場合の違い

| | Letforge の CLI | 各ライブラリからコピー |
| --- | --- | --- |
| 必要なもの | Node.js 22 以上。リポジトリは要らない | リポジトリの取得（プレイグラウンドやカタログからの 1 点ずつのコピーは不要） |
| 入るもの | 指定した部品・アイコンと、それが使うファイルだけ。効果音は一式 | フォルダ一式 |
| テーマの連動 | 見た目・アイコン・音・動きがまとめて切り替わる | 自分でつなぐ |
| 更新 | 自分の変更を残して更新する | 自分で置き換える |
| イラスト | 入らない（Glyphlet からコピーする） | 使える |

同じプロジェクトで両方を使うと、トークンや効果音の設定が 2 つになります。どちらかに決めてください。イラストのように CLI で入らないものを足すのは問題ありません。

## 作る人向け

- [Letforge の設計](../DESIGN.md) と [開発の手引き](../CONTRIBUTING.md)
- 各ライブラリの設計：[Trellislet](https://github.com/Nagatani/Trellislet/blob/main/DESIGN.md)、[Glyphlet](https://github.com/Nagatani/Glyphlet/blob/main/DESIGN.md)、[Plucklet](https://github.com/Nagatani/Plucklet/blob/main/DESIGN.md)
