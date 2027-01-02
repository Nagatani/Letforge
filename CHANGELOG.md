# 変更履歴

利用者に影響する変更を、新しい順に載せます。「確かめること」は、更新したときに見た目や動きが変わる点です。

## 0.28.0（2027-01-03）

### 追加

- 部品（試験中）
  - `DateRangePicker`：開始日と終了日を、手で打つか 1 つのカレンダーで選ぶ。「今月」「先月」「今年度」などの候補を出せる
  - `TimeInput`：「930」「9時半」「午後3時」を読み取る時刻の欄。刻みと範囲を指定でき、`25:00` のような書き方も認められる
  - `Stack`・`Inline`・`Grid`・`Container`：並びと余白を、CSS を書かずに決める。間隔は `--tl-space-1`〜`6` から選ぶ
- `letforge guide --checklist`：検査では分からないアクセシビリティの項目を、WCAG 2.2 のレベル A・AA に沿って、人が確かめるための一覧にする（[達成基準ごとの受け持ち](https://github.com/Nagatani/Trellislet/blob/main/docs/wcag.md)）

- React 版の部品を、shadcn の CLI でも入れられるようにした：`npx shadcn add https://nagatani.github.io/Letforge/r/button.json`。同じ内容のファイルが入り、あとから `letforge add` で引き継げる（[できないこと](https://github.com/Nagatani/Letforge/blob/main/docs/cli.md#shadcn-の-cli-で入れる)）

### 変更

- 画面のひな形は、`screens.css` の代わりに新しい並びの部品を使う。置いてある画面と `screens.css` は変わらず、そのまま使える
- 規則の根拠に示す達成基準の名前を、WAIC の新しい日本語訳にそろえた

## 0.27.0（2027-01-03）

### 追加

- [テーマを作る](https://nagatani.github.io/Letforge/#/theme)：ブランドの色を 1 つ選ぶと、読みやすさの基準に届く色の一式を、明暗と高コントラストの両方で作る。角丸・書体・アイコン・効果音も選べる。できたコードを `letforge init --theme <コード>` に渡すと、同じテーマになる（[説明](https://github.com/Nagatani/Letforge/blob/main/packages/cli/README.md#自分のテーマを作る)）
- `letforge show <部品>`：props・イベント・見本・使い分けを、部品ごとに表示する。`--json` もある
- `letforge mcp`：AI の道具に、部品の説明と検査を渡す MCP サーバー（[説明](https://github.com/Nagatani/Letforge/blob/main/packages/cli/README.md#ai-に規則を伝える)）
- 公開ページに [llms.txt](https://nagatani.github.io/Letforge/llms.txt) と、部品ごとの Markdown
- Web Components 版：React・Vue・Svelte の型と、VS Code・JetBrains の補完データを、入れた部品の分だけ `editor/` に置く（[説明](https://github.com/Nagatani/Letforge/blob/main/packages/cli/README.md#エディタの補完と型)）。パッケージ版では `letforge/types/react` など

### 確かめること

- Web Components 版で `tl-*` の型を自分で宣言している場合は、`letforge update` のあとに、自分の宣言を消してください。同じ要素の型が 2 つになり、型検査で誤りになります

## 0.26.0（2027-01-03）

### 追加

- 高コントラスト：`data-contrast="more"` で、テーマの色味を保ったまま、文字を 7:1、枠と塗りを 4.5:1 以上にする。`auto` は OS の設定に合わせる。画面からは `update({ contrast: 'more' })`（[説明](https://github.com/Nagatani/Trellislet#見やすさの設定)）
- 強制カラー（Windows のコントラスト テーマ）で、スイッチのオンとオフ、選択中の項目、進み具合などが見分けられる
- `letforge tokens`：色や寸法を、Design Tokens の標準形式か Figma 用の JSON で書き出す。[公開ページ](https://nagatani.github.io/Letforge/)からも保存できる（[説明](https://github.com/Nagatani/Letforge/blob/main/packages/cli/README.md#色や寸法を-json-で書き出す)）
- 画面の言葉の規則 `button-text` `error-text` `term`：「送信」だけのボタンや、直し方のないエラー文を知らせる。使う言葉は `letforge.json` の `check.terms` で決められる

### 確かめること

- Avatar の在席の印に形を足しました。在席は塗り、取り込み中は横線、離席は輪です。色だけでは見分けにくい人がいるためです
- `letforge check` の「推奨」の指摘が、言葉の規則の分だけ増えることがあります。`--strict` で使っているときは、`--baseline` で今ある分を記録できます

## 0.25.0（2027-01-03）

### 追加

- ErrorSummary：フォームの誤りを上部にまとめ、各欄へのリンクを並べる。ひな形 `form` でも使っている
- DataTable に、行の選択と一括操作（`selection`）、サーバー側の検索・並べ替え・ページ分け（`server`）、見出しと先頭列の固定（`maxHeight` `stickyFirstColumn`）、列の表示切り替え（`columnVisibility`）。Web Components 版は `selectable` `remote` `max-height` `sticky-first-column` `column-picker`
- ひな形 `list`：選んだ人をまとめて外せる。一部だけ失敗したときは、外せなかった人を選んだまま残す
- RadioGroup と PinInput に `id` を渡せる

### 修正

- `tl-checkbox` を、一部だけ選んだ状態から押すと、オンにならずオフになっていた
- 文字のないチェックボックスの押せる範囲が狭かった

### 確かめること

- DataTable は、ページ分けをしないとき 1,000 行までを目安にしてください。それより多いと、並べ替えなどに時間がかかります
- ひな形 `form` と `list` は、置いたあとのファイルを自動では変えません。新しい書き方を使うときは、置き直すか見比べてください

## 0.24.0（2027-01-03）

### 追加

- `letforge check --fix`：結果が変わらない書き換えだけを自動で行う。`--near` で近い大きさにも置き換え、`--dry-run` で差分だけを見る（[説明](https://github.com/Nagatani/Letforge/blob/main/packages/cli/README.md#自動で直す)）
- `letforge check --baseline`：今ある指摘を記録し、新しく増えた分だけを知らせる
- `letforge check --format github | sarif | compact`：PR の行やエディタに指摘を出す
- 部品に成熟度（試験中・安定・廃止予定）を付け、`letforge list` と指示書に示す。廃止予定のものを使っていると、`update` と `check` が代わりを示す
- 部品ごとに、アクセシビリティをどこまで確かめたかを[ショーケース](https://nagatani.github.io/Trellislet/)に示す

### 修正

- Calendar・DatePicker の、前後の月の日付が薄くて読みにくかった
- LedgerTable を、狭い画面でキーボードで横に動かせなかった

### 確かめること

- 前後の月の日付は、曜日の色が付かず、`--tl-text-muted` の色になります
- LedgerTable は、Tab キーで表の枠にも止まるようになります（DataTable と同じ）

## 0.23.1（2027-01-02）

### 修正

Web Components 版の寸法を、React 版にそろえました。

- `tl-button`（`icon-only`）・`tl-input`・`tl-select`・`tl-segmented-control` に入れたアイコンが、1.15 倍大きかった
- `tl-menu` のボタンのアイコンと矢印が小さかった
- `tl-checkbox` のチェックと横線が細かった
- `tl-clause-list` の見出しの行間が広かった
- `tl-checkbox`・`tl-switch`・`tl-calendar`・`tl-approval-stamps` を置いた行が、周りの文字の行間の分だけ高くなることがあった

### 確かめること

- Web Components 版では、上の部品の見た目が数 px 変わります。大きさを CSS で調整していた場合は、その調整が要らなくなっていないか確かめてください
- React 版は、`ClauseList` の見出しの行間を部品が決めるようになりました。`base.css` を読み込んでいる場合、見た目は変わりません

## 0.23.0（2027-01-02）

### 追加

- `letforge update` が、編集したファイルにも、自分の変更を残したまま新しい版を取り込む。違う場所の変更は自動で合わせ、同じ場所を変えていたときだけ、ファイルに触れずに知らせる（[説明](https://github.com/Nagatani/Letforge/blob/main/docs/cli.md#編集したファイルは変更を残して更新する)）
- `letforge update --conflict`：同じ場所を変えていたファイルに、両方の内容を印付きで書き込む
- 更新の PR に、変更を残して更新したファイルと、取り込めなかった変更の差分を載せる

### 確かめること

- 編集したファイルも `update` で書き換わります。先にコミットし、`git diff` で確かめてください
- 編集したファイルがあっても、新しい版で中身が変わっていなければ、`update` の終了コードは 0 になります（これまでは 1）
- 合わせるために、前の版を GitHub Releases から取得することがあります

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
