# Letforge 設計書

UI（Trellislet）、アイコン（Glyphlet）、効果音（Plucklet）を 1 つの感覚として扱うための統合環境。
この文書は、3 つのリポジトリの調査結果と、統合側で守る約束をまとめたものです。

## 1. 全体像

```
packages/plucklet    効果音      git submodule（Nagatani/Plucklet）
packages/glyphlet    アイコン    git submodule（Nagatani/Glyphlet）
packages/trellislet  UI          git submodule（Nagatani/Trellislet）
        ▲ exports で参照（コピーしない）
packages/kit         @letforge/kit  連携レイヤー
        ▲
packages/cli         @letforge/cli  別案件へ必要なファイルだけをコピーする CLI
apps/hub             @letforge/hub  体験ページ・実用デモ・コマンドビルダー
scripts/             サブモジュールの状態確認と PR 作成の補助
```

依存の向きは下から上への一方向だけ。サブモジュールは Letforge の存在を知らない。

## 2. 調査結果

| | Plucklet | Glyphlet | Trellislet |
| --- | --- | --- | --- |
| 本体 | `src/sound-engine/` | `src/lib/react/` `src/lib/svg/` | `src/components/` `src/react-layer/` `src/web-components/` |
| 規模 | 86 音 × 10 テーマ | アイコン 298 × 8 種の描き方、イラスト 34、アニメーション 22、動きのプリセット 45 | 59 種（React の 2 形式と Web Components） |
| テーマの切り替え | `setTheme()`（エンジン全体） | `variant` などの props（1 個ずつ） | `data-theme` `data-mode` 属性 |
| 実行時の依存 | なし | React（React 版のみ） | React 19（React 版のみ） |
| 配布 | フォルダのコピー | フォルダのコピー | ファイルのコピー、書き出し CLI |
| パッケージ管理 | npm（`package-lock.json`） | 同左 | 同左 |

### 統合上の課題と対応

| 課題 | 対応 | 場所 |
| --- | --- | --- |
| `exports` がなく、パッケージ名で import できない | `exports` と `sideEffects` を追加 | 3 リポジトリ |
| Toast、DataTable、`<tl-alert>` のアイコンが内蔵のもので固定 | `icon` / `icons` / `icon` スロットを追加 | Trellislet |
| DataTable のページ移動を外から知れない | `onPageChange` を追加 | Trellislet |
| Glyphlet にテーマの概念がない | kit の `Icon` が context から `variant` と線幅を渡す | kit |

サブモジュール側の変更は、それぞれの `main` に取り込み済み。既定の表示と既存の使い方は変えていない。

## 3. 依存方針

| パッケージ | `dependencies` | `peerDependencies` |
| --- | --- | --- |
| kit | ワークスペース内の 3 つだけ | `react` / `react-dom`（任意。Web Components 版には不要） |
| cli | なし（Node.js の標準モジュールだけ） | なし |
| hub | kit と cli、React | — |

ビルドとテストの道具（Vite、TypeScript、Vitest、jsdom）は `devDependencies` に限る。テストで検査する。

## 4. 連携レイヤー（`packages/kit`）

```
src/core/       DOM にも React にも依存しない部分と、テーマの状態管理
  presets.ts    プリセットの定義
  controller.ts 状態を持ち、UI・アイコン・音の 3 つへ配る（React 版と Web Components 版で共用）
  events.ts     「どの操作で、どの音を鳴らすか」の対応表
  dispatcher.ts 1 回の操作で鳴る音を 1 つに絞る
  engine.ts     Plucklet との接点
src/react/      Provider、フック、音とアイコンを配線した部品
src/elements/   startLetforge()、<lf-icon>
```

### プリセット

| | UI | アイコン | 音 |
| --- | --- | --- | --- |
| `minimal` | `minimal` | Outline、線幅 1.75 | `modern` |
| `soft` | `soft` | Duotone、線幅 2 | `organic` |
| `brutal` | `brutal` | Retro（線画に変えたときの線幅は 2.75） | `retro` |
| `formal` | `formal` | Outline、線幅 1.5 | `felt` |
| `classic` | `classic` | Organic、線幅 2.5 | `mechanical` |
| `cyber` | `cyber` | Cyberpunk、線幅 2 | `cyberpunk` |
| `wa` | `wa` | Wa（線画に変えたときの線幅は 2） | `wa` |
| `showa` | `showa` | Showa、線幅 2.25 | `vintage` |

`ui` `icon` `sound` と、出入りの動き `motion`（省略時は `ui` と同じ）は個別に上書きできる。`setPreset()` はこれらを揃える操作なので上書きを消す。
上書きを残したまま変えるときは `update({ preset })` を使う。

文字の大きさ（`textSize`）は読みやすさの設定なので、明るさや音量と同じくプリセットに含めない。`data-text-size` として反映する。
押せる範囲（`density`）も同じくプリセットに含めない。省略したときは属性に触れず、HTML に書いた `data-density` を生かす。
部品の中の文字は `--tl-text-md`（14px）を基準とし、文章の既定は `--tl-text-body`（`--tl-text-lg` = 16px）とする。`--tl-text-2xs`（11px）と `--tl-text-xs`（12px）は `sm` 倍率時でも下限を下回らないようにクランプする。

### 1 つの操作に 1 つの音

「削除」を押すと、ボタン、モーダルの終了、通知の 3 つが同時に起きる。すべて鳴らすと濁るので、同じタスクの中で
起きた要求は、もっとも意味の強い 1 つだけを鳴らす。

> 明示的な `play()` ＞ 通知 ＞ 部品に指定した音（`sound`） ＞ 開閉 ＞ 切り替え ＞ 押下

### 部品の中のアイコン

×、矢印、チェックなど Trellislet が内側で使うアイコンも、描き方に合わせる。React 版は `LetforgeProvider` が `IconSetProvider` を、
Web Components 版は `startLetforge()` が `setIcons()` を呼ぶ。`outline` と `duotone` では Trellislet の標準のアイコンを使う。

### アイコンの大きさ

`fitIcon()` が描き方に合う大きさに直す。`retro` は 16px の倍数にそろえ、1 ドットを整数の画素にする。
`organic` は筆のゆらぎがつぶれないよう 1.2 倍にし、線幅も 2.5 にする。

### 動きは CSS、音は対応表

モーダルや通知の出入りは Trellislet のトークン（`data-motion`）だけで動かし、kit は属性を付けるだけにする。JS で動かすと、React 2 形式と Web Components の 3 通りの実装が要り、`--with-motion` を付けない人にもプリセット一式を配ることになるため。

- 動きは UI のテーマに合わせ、`motion` で上書きできる。プリセットを変えると上書きは消える。
- 開閉の音は `core/events.ts` の `MOTION_EVENTS` で動きに合わせる。音色は `sound` のテーマが決めるので、動きと音色を別々に選んでも合う。`soundMap` と部品の `sound` はこれより強い。
- 通知を閉じる音は、利用者が閉じたときだけ鳴らす。時間が来て消えるたびに鳴ると、作業の邪魔になる。
- 要素を動かす `Motion` などの音は `core/motion-sound.ts` で決める。書いたときだけ鳴らす。画面を開くたびに鳴るのを防ぐため。

### 音とアイコンの接点は 3 ファイルに限る

`core/engine.ts`、`react/icon-set.ts`、`elements/draw-icon.ts` だけが Plucklet と Glyphlet を import する（ほかに、`--with-motion` と `--with-sound` の両方を付けたときだけコピーする `core/motion-sound.ts` と `react/Motion.tsx` がある）。CLI は音やアイコンが不要なとき、
これらと `ui-icons.ts` を空の実装に差し替える。部品側に分岐は要らない。

## 5. CLI（`packages/cli`）

原本を複製して持たず、サブモジュールと kit のファイルをそのまま読む。import 文をたどって必要なファイルだけを集め、
パッケージ名の import を相対パスに書き換えて出力する。

```
<dir>/                 既定は src/letforge
  index.ts             導入済みの部品の入口（生成）
  theme/               tokens.css と、素の HTML に既定の文字を付ける base.css
  components/          または react-layer/、web-components/
  sound-engine/        --with-sound のとき
  icons/               --with-icons のとき。使うアイコンだけ
  motion/              --with-motion のとき。動きのプリセット一式
  guidelines/          --with-inspector のとき。画面の校正パネル（index.ts からは読み込まない）
  kit/                 テーマの切り替えと、音・アイコンの配線
<dir> の隣の screens/  --templates のとき。画面のひな形
letforge.json          導入済みの内容と、書き出したファイルのハッシュ
```

- **編集したファイルは上書きしない**。書き出した時点のハッシュと違えば残し、`--force` のときだけ上書きする。`add` の `--force` は名指ししたものに限り、すべてに効くのは `update --force` だけにする。
- **編集したファイルの更新は、3 つの内容の突き合わせで行う**（`merge.ts`）。元の内容は、`letforge.json` のハッシュと合うものだけを使う。複製を利用者のリポジトリに置かず、Git の履歴か過去の版から取り出す。ぶつかったときは勝手に印を書き込まず、残して知らせる（自動の PR でビルドを壊さないため）。
- **古い版で書き戻さない**。npx は一度取得した版を使い続けるので、`letforge.json` に版を記録し、それより古い CLI では止まる。通信して最新版を調べることはしない。
- **消すのは、自分が書き出して、編集されていないファイルだけ**。`remove` は、今回の変更で要らなくなったものに限って消す。
- **つまずきは、文書より先に CLI で知らせる**。音の付け忘れ、整形による「編集済み」、`index.ts` の編集、`letforge.json` の紛失などは `notes.ts` で見つけ、直し方のコマンドまで示す。
- **ひな形は letforge.json に記録しない**。置いた後は利用者のファイルなので、更新の対象にも、編集の検出の対象にもしない。使う部品は import 文から求める。
- **1 フォルダ 1 形式**。React の 2 形式と Web Components は混ぜない。
- アイコンは 1 個単位で抜き出す。効果音はテーマ間で音量を揃えてあるので、エンジンを丸ごとコピーする。
- 配布用のビルドは、型を取り除いた JavaScript と原本を 1 つの tarball にまとめる。ハブと同じ場所に置き、
  npm に公開しなくても `npx <URL>` で使えるようにする。

- `check` と `guide` の規則は Trellislet の `src/guidelines/` に置く。CLI はファイルの読み書きと設定（`letforge.json` の `check`）だけを受け持ち、部品の知識を二重に持たない。
- 版の付かない `letforge.tgz` を公開ページに置き、いつも最新版を指すようにする。版の付いたものは GitHub Releases に残す。ロックファイルは URL と中身を記録するので、一度出したものは消さず、差し替えない。
- **更新の自動化は、利用者のリポジトリで動く GitHub Actions にする**（`automate`）。ワークフローは最新の CLI を呼ぶだけにし、更新の処理は `update` に置く。古いワークフローのままでも、新しい版の処理が動く。
- 自動で作る PR では、ほかの CI が承認待ちになる。そのため、検査はワークフローの中で行い、失敗しても結果を書いて PR にする。版ごとに 1 度だけ作り、利用者が閉じた PR は作り直さない。

### npm パッケージ（`scripts/library.ts`）

- **`plan()` の結果をそのまま変換する**。全部品を書き出したものに型と拡張子を付けるだけなので、コピー版と中身が食い違わない。CSS は `react-layer` 形式を 1 つにまとめ、JavaScript からは読み込まない（Next.js や Node.js でもそのまま動く）。
- **重いものは、使う人だけに届ける**。効果音は `engine` に渡したときだけ、Web Components のアイコンは選ばれた描き方だけを読み込む。JSX の結果には `/*#__PURE__*/` を付ける。ないと、使わないアイコンがすべて残る。
- **CLI と同じ tarball にする**。`npx letforge check` が、依存に入れた版で動く。React は任意の peerDependency にし、CLI だけを使う人には求めない。
- **`dependencies` に `letforge` があり、`letforge.json` に `format` がなければ、パッケージで使うプロジェクトとみなす**。`devDependencies` だけなら、コピーで使うプロジェクトのままにする。
- **`migrate` は利用者のコードを書き換えない**。`src/letforge/` を、パッケージを読み込む薄いファイルに置き換える。`import` の書き換えは、別名や再輸出を取りこぼすおそれがある。
- **公開する名前は `tests/api.txt` に記録する**。意図せず減ったときに気づけるようにする。

## 6. 統合ハブ（`apps/hub`）

kit の部品だけで画面を組む。部品の一覧やコマンドは CLI の実装をそのまま使うため、画面と CLI がずれない。

## 7. サブモジュールの運用

- `main` へ直接 push しない。作業ブランチから PR を出す。
- 統合側が参照するコミットは、必ず元リポジトリへ push 済みのものにする。手順は [CONTRIBUTING.md](CONTRIBUTING.md)。

## 8. テスト

| 対象 | 手段 |
| --- | --- |
| プリセット、上書き、保存、音の絞り込み、部品の配線 | Vitest ＋ jsdom |
| CLI が書き出したファイル | 一時フォルダへ実際に書き出し、`tsc` と描画・クリックで確認 |
| npm パッケージ | 作った tarball を一時フォルダに入れ、型検査（bundler と NodeNext）、Node.js での読み込みと描画、ビルド後の大きさ、全部品の `eject`、3 形式からの `migrate` を確認 |
| コマンドビルダー | 生成した文字列を CLI の引数解析に通して往復を確認 |
| 全体 | `pnpm check`（型検査、テスト、ビルド） |
