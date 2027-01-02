# 変更履歴

利用者に影響する変更を、新しい順に載せます。「確かめること」は、更新したときに見た目や動きが変わる点です。

## 0.22.2（2027-01-02）

### 変更

- 更新の PR は、コピーしたファイルが変わる版だけで作る。入れていない部品や CLI だけが変わった版では作らない
- PR の「更新しなかったファイル」には、編集したもののうち、新しい版で中身が変わったものだけを載せる

### 確かめること

- すでに置いたワークフローも、そのままで新しい動きになります
- 編集して残したファイルがあると、`letforge.json` に `skipped` が加わることがあります。書き換えないでください

## 0.22.1（2027-01-02）

### 修正

- `letforge automate`：モノレポで、ほかのパッケージを先にビルドする必要があると、検査が必ず失敗する。リポジトリ全体のスクリプトがあれば、そちらを使う

### 確かめること

- すでに置いたワークフローは変わりません。モノレポで検査が失敗するときは、`letforge automate --force` で作り直してください

## 0.22.0（2027-01-02）

### 追加

- 過去の版を [GitHub Releases](https://github.com/Nagatani/Letforge/releases) に残す。版の付いた URL が、次の版が出ても使える
- `letforge automate`：新しい版が出たら、更新して検査し、PR を作る GitHub Actions の設定を置く（[説明](https://github.com/Nagatani/Letforge/blob/main/docs/update.md)）
- npm に公開していなくても、URL を指定してパッケージとして使えるようにする。`letforge update` が `package.json` の URL を新しくする
- `letforge update --summary`：変更点と、残したファイルを Markdown で書き出す

### 確かめること

- コピーされるファイルの中身は、0.21.0 と同じです

## 0.21.0（2027-01-02）

### 追加

- npm パッケージとして使うための入口（`letforge/react`、`letforge/elements`、`letforge/icons` など）。npm には公開していません（[使い方](https://github.com/Nagatani/Letforge/blob/main/docs/package.md)）
- `letforge eject`：パッケージの部品を、自分のファイルとして取り出す
- `letforge migrate`：コピーで使っているプロジェクトを、コードを書き換えずにパッケージへ切り替える

### 確かめること

- コピーで使う場合の動きは変わりません。Web Components 版では `kit/elements/` の 2 ファイルが更新されます

## 0.20.0（2027-01-01）

### 追加

- `Button` と `IconButton` の `pressed`（オンとオフを切り替えるボタン）
- `Slider` の `resetValue`（基準値に戻すボタン）
- `Toast` の `variant="info"`
- `--single-preset` で、`tokens.css` もそのテーマだけにする

### 修正

- `Card` の見出しと操作が、狭い幅で 1 文字ずつの縦書きになったり、切れたりする

### 確かめること

- `--single-preset` を使い、画面の一部に `data-theme` でほかのテーマを当てていると、見た目が変わります
- `aria-pressed="true"` を自分で付けた `secondary`・`outline`・`ghost` のボタンに、オンの見た目が付きます

## 0.19.0（2026-12-30）

### 追加

- `letforge update`、`letforge remove`、`letforge status`
- 新しい版で作ったプロジェクトを、古い CLI で書き戻さないようにする確認

これより前の変更は、[コミットの履歴](https://github.com/Nagatani/Letforge/commits/main)を見てください。
