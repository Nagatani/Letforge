import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import { animationCatalog, iconCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { MATURITY_LABELS, renderChecklist, type Deprecation } from '../../trellislet/src/guidelines/index.ts';
import { TEMPLATES } from '../../trellislet/src/templates/catalog.ts';
import type { ComponentName } from '../../kit/src/core/components.ts';
import { PRESET_NAMES, type PresetName } from '../../kit/src/core/presets.ts';
import { diffTexts, findBases, mergeTexts, renderRelease, type Render } from './merge.ts';
import { automation, writeAutomation } from './automate.ts';
import { changesBetween } from './changes.ts';
import {
  BASELINE_FILE, checkProject, formatCompact, formatFindings, formatGithub, formatSarif, guideFor, LEVELS, planFixes, withoutKnown, writeBaseline, writeFixes, writeGuide,
  type CheckTarget,
} from './check.ts';
import { LATEST, releaseUrl } from './command.ts';
import { COMPONENT_NAMES, componentName, elementName, FORMATS, pascal, type Format } from './names.ts';
import {
  brokenIndex,
  findParentProject,
  formatterNote,
  hasGuide,
  lostConfig,
  ownedBy,
  similar,
  unwired,
  usages,
  frameworksOf,
  hasDirective,
  usesServerComponents,
} from './notes.ts';
import { applyMigration, dependsOnPackage, eject, packageUrl, planMigration, readPackageProject, replacePackageUrl, writeEjected, type PackageProject } from './package.ts';
import { literal, merge, plan, type AddRequest } from './plan.ts';
import {
  checkDir,
  CONFIG_FILE,
  createProject,
  DEFAULT_DIR,
  deleteFiles,
  hash,
  HOW_TO_RENEW,
  inspectFiles,
  isStorageKey,
  readProject,
  UsageError,
  writeFiles,
  type Project,
  type Result,
} from './project.ts';
import { describe, readSources } from './registry.ts';
import { serve, type McpTool } from './mcp.ts';
import { llmsFiles, renderSpec, specsOf, type View } from './render.ts';
import { templateComponents, templatesDir, writeTemplates } from './templates.ts';
import { brandCss, brandSettings, decodeBrand, encodeBrand, type Brand } from './brand.ts';
import { exportTokens, MODES, themesIn, TOKEN_FORMATS, tokenFiles } from './tokens.ts';
import { isNewer, VERSION } from './version.ts';

const THEME_PAGE = 'https://nagatani.github.io/Letforge/#/theme';

const HELP = `letforge — UI・アイコン・効果音が連動するデザインシステムの道具

使い方
  letforge init                    共通のファイル（theme/、テーマの切り替え）を置く
  letforge add <部品...>           部品をコピーする。例: letforge add button modal --with-sound
  letforge update                  導入済みのファイルを、この CLI の版に更新する
  letforge automate                新しい版が出たら更新の PR を作る、GitHub Actions の設定を置く
  letforge remove <部品...>        部品を外し、使わなくなったファイルを消す
  letforge status                  導入済みの内容と、編集したファイルを表示する
  letforge list [種類]             一覧を表示する。種類: components / icons / sounds / animations / motions / templates / rules
  letforge show <部品...>          部品の props・見本・使い分けを表示する
  letforge check [パス...]         自分の画面が、デザインの規則に沿っているか調べる
  letforge guide                   規則と部品の使い分けを、AI や人に渡す指示書として出力する
  letforge mcp                     AI の道具に、部品の説明と検査を渡す（MCP サーバー）
  letforge tokens                  色や寸法を、Figma などで読める JSON（DTCG 形式）にする
  letforge eject <部品...>         パッケージの部品を、自分のファイルとして取り出す
  letforge migrate                 コピーで使っているプロジェクトを、パッケージに切り替える
  letforge --version               CLI の版を表示する

init と add
  --format <形式>    ${FORMATS.join(' | ')}（既定は react-modules）
  --dir <フォルダ>   書き出し先（既定は ${DEFAULT_DIR}）
  --preset <名前>    ${PRESET_NAMES.join(' | ')}（既定は minimal）
  --theme <コード>   公開ページの「テーマを作る」で作ったテーマを使う。none で元のテーマに戻す
  --single-preset    指定プリセットの色と形・アイコンセット・効果音テーマだけを含める
  --storage-key <名前>
                     選んだテーマを、この名前でブラウザに保存する
  --use-client       'use client' を付ける。Next.js などでは、指定しなくても付く（React のみ）
  --force            編集済みのファイルも上書きする。add では、そのコマンドに書いたものだけ
  --dry-run          書き込まずに、対象のファイルだけを表示する
  --cwd <フォルダ>   対象のプロジェクト（既定は今いるフォルダ）

add
  --with-sound       効果音をコピーし、部品の操作に配線する
  --with-icons       関連するアイコンをコピーし、部品に組み込む
  --icons <名前,...> アイコンを名前で追加する。部品を指定せずに使ってもよい
  --animations <名前,...>
                     CSS アニメーションの絵（読み込み中など）を名前で追加する
  --with-motion      要素を動かすプリセットと、その部品をコピーする
  --with-inspector   画面の校正パネルをコピーする（開発中だけ読み込む）
  --templates <名前,...>
                     画面のひな形と、それが使う部品をコピーする（React のみ）
  --all              すべての部品をコピーする

update（--force、--dry-run、--cwd、--preset、--theme、--single-preset、--storage-key、--use-client も使える）
  --force            編集済みのファイルも、自分の変更を捨てて上書きする
  --conflict         同じ場所を両方で変えたファイルに、両方の内容を印（<<<<<<<）付きで書き込む
  --summary <ファイル>
                     新しい版でファイルが変わるとき、変更点と残したファイルを Markdown で書き出す

automate（--force、--dry-run、--cwd も使える）
  --force            編集したワークフローを、作り直したもので上書きする

remove（--dry-run、--cwd も使える）
  --icons <名前,...> --animations <名前,...>
                     アイコンやアニメーションを外す
  --sound --motion --inspector
                     効果音・動きのプリセット・校正パネルを外す

eject と migrate（--dry-run、--cwd も使える）
  --force            eject では、既にあるファイルを上書きする。migrate では、引き継げない変更を捨てる

list
  --wc               Web Components 版の props・イベント・スロット・CSS 変数も表示する
  --json             JSON で出力する

show
  --react | --wc     片方の版だけを表示する。プロジェクトの中では、その形式だけになる
  --json             JSON で出力する

どのコマンドも、letforge.json より古い CLI では止まる。承知の上で使うには --allow-older

check
  --strict           「推奨」の指摘だけでも、終了コードを 1 にする
  --fix              結果が変わらない書き換えだけを行う（トークンと同じ大きさの直書き、廃止予定の名前）
  --near             --fix で、近い大きさへの置き換えもする。見た目が少し変わる
  --dry-run          --fix で直す内容を表示し、書き込まない
  --baseline         今ある指摘を ${BASELINE_FILE} に記録する。次からは、増えた分だけを知らせる
  --format <形式>    text | json | compact（エディタ向け） | github（PR の行に表示） | sarif
  --json             --format json と同じ

guide
  --write <ファイル> AGENTS.md などに書き込む。印で囲んだ範囲だけを書き換える
  --checklist        人が確かめるアクセシビリティの項目を出力する

tokens
  --format <形式>    ${TOKEN_FORMATS.join(' | ')} | css（既定は dtcg）。figma は、Figma が読み込める値だけにする。css は --theme の分だけ
  --theme <コード>   公開ページで作ったテーマを重ねる
  --preset <名前>    このテーマだけにする
  --mode <明暗>      ${MODES.join(' | ')}。この明暗だけにする
  --write <フォルダ> テーマと明暗ごとのファイルを書き込む。指定しなければ、1 つだけを画面に出す
`;

const COMMON = {
  format: { type: 'string' },
  dir: { type: 'string' },
  preset: { type: 'string' },
  theme: { type: 'string' },
  'single-preset': { type: 'boolean', default: false },
  'storage-key': { type: 'string' },
  'use-client': { type: 'boolean', default: false },
  'allow-older': { type: 'boolean', default: false },
  force: { type: 'boolean', default: false },
  'dry-run': { type: 'boolean', default: false },
  cwd: { type: 'string' },
} as const;

function parse<const T extends NonNullable<ParseArgsConfig['options']>>(args: string[], options: T) {
  try {
    return parseArgs({ args, options, allowPositionals: true });
  } catch (error) {
    throw new UsageError((error as Error).message);
  }
}

function oneOf<T extends string>(name: string, value: string | undefined, allowed: readonly T[]): T | undefined {
  if (value === undefined || allowed.includes(value as T)) return value as T | undefined;
  throw new UsageError(`${name} は ${allowed.join(' / ')} のどれかを指定してください: ${value}`);
}

function checkAssets({ icons, animations }: { icons: readonly string[]; animations: readonly string[] }) {
  for (const [kind, label, names, catalog] of [
    ['icons', 'アイコン', icons, iconCatalog],
    ['animations', 'アニメーション', animations, animationCatalog],
  ] as const) {
    const unknown = names.filter((name) => !catalog.some((item) => item.name === name));
    if (unknown.length > 0) {
      throw new UsageError(`${label}が見つかりません: ${unknown.join(', ')}${similar(unknown, catalog.map(({ name }) => name))}\n一覧: letforge list ${kind}`);
    }
  }
}

const split = (value = '') => value.split(',').map((name) => name.trim()).filter(Boolean);

interface CommonValues {
  format?: string;
  dir?: string;
  preset?: string;
  theme?: string;
  'single-preset'?: boolean;
  'storage-key'?: string;
  'use-client'?: boolean;
  'allow-older'?: boolean;
  cwd?: string;
}

/** 設定を読む。新しい版で作られた設定を、古い版で書き戻さない。 */
function loadProject(cwd: string, allowOlder = false): Project | null {
  const project = readProject(cwd);
  if (project?.version && isNewer(project.version) && !allowOlder) {
    throw new UsageError(
      `この CLI は ${VERSION} ですが、プロジェクトは ${project.version} で作られています。続けると、ファイルが古い版に戻ります。\n${HOW_TO_RENEW}`,
    );
  }
  return project;
}

const PACKAGE_UPDATE = 'このプロジェクトは letforge パッケージを使っています。';

function requireProject(cwd: string, allowOlder = false): Project {
  if (readPackageProject(cwd)) {
    const how = packageUrl(cwd) ? `npx ${LATEST} update` : 'npm update letforge';
    throw new UsageError(`${PACKAGE_UPDATE}コピーしたファイルはないので、このコマンドは要りません。\n更新は ${how}、いまの版は npm ls letforge で行えます`);
  }
  const project = loadProject(cwd, allowOlder);
  if (!project) throw new UsageError(`${CONFIG_FILE} がありません: ${cwd}\n先に letforge init か add を実行してください`);
  return project;
}

/** 既存の設定を読むか、なければ指定に沿って新しく用意する。 */
function parseTheme(code: string): Brand {
  const brand = decodeBrand(code);
  if (typeof brand === 'string') throw new UsageError(`--theme を読めません。${brand}\nコードは ${THEME_PAGE} で作れます`);
  return brand;
}

function openProject(values: CommonValues): { cwd: string; project: Project; isNew: boolean; lost: boolean; presetChanged: boolean } {
  const cwd = openDirectory(values.cwd);
  const format = oneOf<Format>('--format', values.format, FORMATS);
  const asked = oneOf<PresetName>('--preset', values.preset, PRESET_NAMES);
  const brand = values.theme === undefined || values.theme === 'none' ? undefined : parseTheme(values.theme);
  if (brand && asked && brand.base !== asked) throw new UsageError(`--theme は ${brand.base} を元にしています。--preset ${asked} とは一緒に使えません`);
  const preset = brand?.base ?? asked;
  const dir = values.dir === undefined ? undefined : checkDir(cwd, values.dir);
  const singlePreset = values['single-preset'] === true;
  const storageKey = values['storage-key'];
  if (storageKey !== undefined && !isStorageKey(storageKey)) {
    throw new UsageError(`--storage-key に使えるのは、半角の英数字と . _ : - です: ${storageKey}`);
  }
  const existing = loadProject(cwd, values['allow-older']);
  const useClient = values['use-client'] || (existing?.useClient ?? (usesServerComponents(cwd) || hasDirective(join(cwd, dir ?? DEFAULT_DIR))));
  // 型は、使っているフレームワークの分だけを置く。ないものを宣言すると、型検査で誤りになる
  const frameworks = (existing?.format ?? format) === 'wc' ? { frameworks: frameworksOf(cwd) } : {};
  if (!existing) {
    const parent = values.cwd === undefined ? findParentProject(cwd) : undefined;
    if (parent) {
      throw new UsageError(`上のフォルダに ${CONFIG_FILE} があります: ${parent}\nそちらで実行してください。ここに別の 1 組を作るなら --cwd . を付けます`);
    }
    return {
      cwd,
      project: {
        ...createProject(dir ?? DEFAULT_DIR, format ?? 'react-modules', preset ?? 'minimal', singlePreset),
        ...(brand && { theme: encodeBrand(brand) }),
        ...(storageKey !== undefined && { storageKey }),
        ...(useClient && { useClient }),
        ...frameworks,
      },
      isNew: true,
      lost: lostConfig(cwd, dir ?? DEFAULT_DIR),
      presetChanged: false,
    };
  }
  checkAssets(existing);
  if (format && format !== existing.format) {
    throw new UsageError(
      `このプロジェクトは ${existing.format} 形式です（${CONFIG_FILE}）。1 つのプロジェクトで形式は混ぜられません`,
    );
  }
  if (dir && dir !== existing.dir) {
    throw new UsageError(`書き出し先は ${existing.dir} に決まっています（${CONFIG_FILE}）`);
  }
  // 元のテーマを変えたら、前に作ったテーマは使えない
  const { theme: current, ...rest } = existing;
  const theme = brand ? encodeBrand(brand) : values.theme === 'none' || (preset && preset !== existing.preset) ? undefined : current;
  return {
    cwd,
    project: {
      ...rest,
      preset: preset ?? existing.preset,
      ...(theme !== undefined && { theme }),
      singlePreset: singlePreset || existing.singlePreset === true,
      ...(storageKey !== undefined && { storageKey }),
      ...(useClient && { useClient }),
      ...frameworks,
    },
    isNew: false,
    lost: false,
    presetChanged: (preset !== undefined && preset !== existing.preset) || theme !== current,
  };
}

export interface Output {
  log(text: string): void;
  warn(text: string): void;
}

interface ReportOptions {
  dryRun: boolean;
  /** --force を付けたか。付けても残ったものは、対象の外にある。 */
  force: boolean;
  /** 書き出そうとした内容。 */
  files: ReadonlyMap<string, string>;
  /** update で見つかった、編集したファイルの元の内容。 */
  bases?: ReadonlyMap<string, string>;
}

function report({ log, warn }: Output, cwd: string, project: Project, { created, updated, kept: allKept, behind, merged, conflicts }: Result, { dryRun, force, files, bases }: ReportOptions) {
  // update では、新しい版で中身が変わっていないものは、残して当然なので知らせない
  const kept = bases ? behind : allKept;
  if (dryRun) {
    for (const name of created) log(`  追加 ${project.dir}/${name}`);
    for (const name of updated) log(`  更新 ${project.dir}/${name}`);
  }
  const how = force ? '名指しした部品のものではないため。すべて上書きするには letforge update --force' : '上書きするには --force';
  for (const name of merged) {
    if (conflicts.includes(name)) warn(`両方の内容を書き込みました: ${project.dir}/${name}（<<<<<<< から >>>>>>> までを直してください）`);
    else log(`  自分の変更を残して更新 ${project.dir}/${name}`);
  }
  for (const name of kept) {
    const reason = !bases ? how : bases.has(name) ? '新しい版と同じ場所を変えているため。両方を書き込んで直すには --conflict' : '書き出したときの内容が見つからないため。自分の変更を捨てて上書きするには --force';
    warn(`編集済みのため残しました: ${project.dir}/${name}（${reason}）`);
  }
  const missing = allKept.includes('index.ts') ? brokenIndex(cwd, project, files.get('index.ts')!) : [];
  if (missing.length > 0) {
    warn(`\nindex.ts を編集しているため、次の行が入っていません。${importPath(project)} から読み込めない部品があります:`);
    for (const line of missing) warn(`  ${line}`);
    warn(`${project.dir}/index.ts を消して letforge update を実行すると直ります。自分の変更は、別のファイルに書いてください。\n`);
  }
  if (kept.length >= 5 && kept.length * 2 >= files.size) {
    warn(`\n多くのファイルが「編集済み」になっています。Prettier などの整形がかかった可能性があります。`);
    warn(`git diff で自分の変更がないことを確かめ、${project.dir}/ を整形の対象から外してから、letforge update --force を実行してください。\n`);
  }
  const summary = `追加 ${created.length}、更新 ${updated.length}${merged.length > 0 ? `、変更を残して更新 ${merged.length}` : ''}${kept.length > 0 ? `、維持 ${kept.length}` : ''}`;
  log(dryRun ? `${summary}（--dry-run のため書き込んでいません）` : `${project.dir} に書き出しました（${summary}）`);
}

/** `--single-preset` で固定したときの注意と、使わなくなったファイルを知らせる。 */
function singlePresetGuide({ log }: Output, project: Project, { unused }: Result, presetChanged: boolean) {
  if (!project.singlePreset) {
    if (presetChanged && project.format !== 'wc') log(`\nLetforgeProvider の initial も ${initialOf(project)} に変えてください。`);
    return;
  }
  log(`\n${project.preset} に固定しています（--single-preset）。実行時にほかのプリセットや効果音テーマへ切り替えないでください。音の再生で例外になります。data-theme でほかのテーマを指定しても、見た目は変わりません。`);
  if (presetChanged && project.format !== 'wc') {
    log(`LetforgeProvider の initial も ${initialOf(project)} に変えてください。`);
  }
  if (unused.length > 0) {
    log(`今の構成では使わないファイルが残っています。自分のコードから読み込んでいなければ削除できます:`);
    for (const name of unused) log(`  ${project.dir}/${name}`);
  }
}

/** Provider に渡す最初の設定。自分のテーマなら、index.ts が公開している値を使う。 */
const initialOf = (project: Project) => (project.theme === undefined ? `{ preset: '${project.preset}' }` : 'themeSettings');

const editorGuide = ({ dir, frameworks = [] }: Project) => `${frameworks.length > 0 ? `${frameworks.join('・')} で使う要素の型は、${dir}/editor/ にあります。読み込まなくても効きます。\n` : ''}HTML で属性の候補を出すには、次を書き足してください:

  VS Code（.vscode/settings.json）  "html.customData": ["./${dir}/editor/vscode.json"]
  JetBrains（package.json）         "web-types": "./${dir}/editor/web-types.json"
`;

const importPath = (project: Project) => `./${project.dir.replace(/^src\//, '')}`;

function initGuide(project: Project): string {
  const path = importPath(project);
  if (project.format === 'wc') return `\nアプリの入口で読み込んでください:\n\n  import '${path}/theme/tokens.css';\n  import '${path}/theme/base.css'; // 素の HTML にも既定の文字を付ける（任意）\n  import '${path}';\n`;
  return `
アプリの入口（main.tsx など）で読み込み、全体を囲んでください:

  import '${path}/theme/tokens.css';
  import '${path}/theme/base.css'; // 素の HTML にも既定の文字を付ける（任意）
  import { LetforgeProvider${project.theme === undefined ? '' : ', themeSettings'} } from '${path}';

  <LetforgeProvider initial={${initialOf(project)}}${project.storageKey ? ` storageKey="${project.storageKey}"` : ''}>
    <App />
  </LetforgeProvider>
`;
}

const inspectorGuide = (project: Project) => `
画面の校正パネルは、開発中だけ読み込んでください（公開用のビルドには含まれません）:

  if (import.meta.env.DEV) {
    void import('${importPath(project)}/guidelines/inspector').then(({ startInspector }) => startInspector());
  }
`;

const templateGuide = (library: string, dir: string, file: string) => `
ひな形は、通知を出せるように ToastProvider の中で使います:

  import { ToastProvider } from '${library}';
  import { ${file} } from './${templatesDir(dir).replace(/^src\//, '')}/${file}';

  <ToastProvider>
    <${file} />
  </ToastProvider>

見本のデータと処理は、props で渡すか、ファイルを書き換えて置き換えてください。
`;

/** はじめて入れたときの案内。 */
function newProjectNotes({ log, warn }: Output, cwd: string, project: Project, lost: boolean) {
  if (lost) {
    warn(`\n${project.dir} に、以前の Letforge のファイルがありますが、${CONFIG_FILE} がありません。`);
    warn(`Git などから ${CONFIG_FILE} を戻せるなら、戻してからやり直してください。前に入れた部品と設定は引き継がれていません。`);
  }
  if (!existsSync(resolve(cwd, 'package.json'))) warn(`\npackage.json がありません: ${cwd}\n違うフォルダで実行していないか、確かめてください。`);
  const note = formatterNote(cwd, project);
  if (note) log(`\n${note}`);
}

/** 指示書を書き込んであれば、作り直すよう知らせる。 */
function guideNote({ log }: Output, cwd: string) {
  const file = hasGuide(cwd);
  if (file) log(`指示書も新しくしてください: letforge guide --write ${file}`);
}

const packageGuide = ({ elements, preset }: PackageProject) =>
  elements
    ? `
アプリの入口で読み込んでください:

  import 'letforge/tokens.css';
  import { startLetforge } from 'letforge/elements';

  startLetforge({ initial: { preset: '${preset}' } });
`
    : `
アプリの入口（main.tsx など）で読み込み、全体を囲んでください:

  import 'letforge/styles.css';
  import { LetforgeProvider } from 'letforge/react';

  <LetforgeProvider initial={{ preset: '${preset}' }}>
    <App />
  </LetforgeProvider>
`;

function init(args: string[], output: Output): number {
  const { values, positionals } = parse(args, COMMON);
  if (positionals.length > 0) throw new UsageError(`init に部品は指定できません。add を使ってください: ${positionals.join(' ')}`);
  const packaged = readPackageProject(openDirectory(values.cwd));
  if (packaged) {
    if (values.theme !== undefined && values.theme !== 'none') {
      parseTheme(values.theme);
      throw new UsageError(`${PACKAGE_UPDATE}作ったテーマは、CSS として書き出して読み込みます:\n\n  npx letforge tokens --format css --theme ${values.theme} --write src/theme`);
    }
    output.log(`${PACKAGE_UPDATE}コピーするファイルはありません。\n${packageGuide(packaged)}`);
    return 0;
  }
  const { cwd, project, isNew, lost, presetChanged } = openProject(values);
  const files = plan(readSources(), project);
  const result = writeFiles(cwd, project, files, { force: values.force, dryRun: values['dry-run'] });
  report(output, cwd, project, result, { dryRun: values['dry-run'], force: values.force, files });
  singlePresetGuide(output, project, result, presetChanged);
  if (!values['dry-run']) {
    output.log(`${initGuide(project)}\n画面を書いたら letforge check で、規則に沿っているか確かめられます。`);
    if (isNew) newProjectNotes(output, cwd, project, lost);
  }
  return result.kept.length > 0 ? 1 : 0;
}

/** 更新の PR などに貼る説明。 */
function summarize(
  from: string | undefined,
  { dir, merged = [], kept = [], diff = () => '', old }: { dir: string; merged?: readonly string[]; kept?: readonly string[]; diff?: (name: string) => string; old?: string | undefined },
): string {
  const details = kept.map((name) => {
    const text = diff(name);
    // PR の本文には長さの上限（65,536 文字）がある
    return text === '' || text.length > 6000
      ? `- \`${dir}/${name}\`\n`
      : `<details><summary><code>${dir}/${name}</code> に入るはずだった変更</summary>\n\n~~~~diff\n${text}\n~~~~\n\n</details>\n`;
  });
  const changes = changesBetween(from, VERSION).map(({ version, text }) => `### ${version}\n\n${text.replace(/^### /gm, '#### ')}\n`);
  return [
    `Letforge を ${from ?? '0.18.0 以前'} から ${VERSION} に更新します。\n`,
    changes.length > 0 && `## 変わったこと\n\n${changes.join('\n')}`,
    merged.length > 0 && `## 自分の変更を残して更新したファイル\n\n編集した内容に、新しい版の変更を合わせました。意図どおりか、差分を確かめてください。\n\n${merged.map((name) => `- \`${dir}/${name}\``).join('\n')}\n`,
    old && `${old}\n`,
    kept.length > 0 &&
      `## 更新しなかったファイル\n\n新しい版と同じ場所を編集しているなどの理由で、前の版のまま残しました。取り込むには、マージしたあとで \`letforge update --conflict\` を実行し、印の付いた場所を直します。\n\n${details.slice(0, 8).join('\n')}${kept.slice(8).map((name) => `\n- \`${dir}/${name}\``).join('')}\n`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** URL で入れたパッケージの版を、この CLI の版にそろえる。 */
function updatePackage(cwd: string, target: CheckTarget, { url, version }: NonNullable<ReturnType<typeof packageUrl>>, summary: string | undefined, dryRun: boolean, { log }: Output): number {
  const next = releaseUrl(VERSION);
  if (version && isNewer(version)) throw new UsageError(`この CLI は ${VERSION} ですが、package.json は ${version} を指しています。\n${HOW_TO_RENEW}`);
  if (url === next) {
    log(`package.json は ${VERSION} を指しています。もっと新しい版にするには、最新の CLI で実行してください:\n\n  npx ${LATEST} update`);
    return 0;
  }
  const old = oldCode(cwd, target);
  if (!dryRun) {
    replacePackageUrl(cwd, url, next);
    if (summary !== undefined && version !== VERSION) writeFileSync(resolve(summary), summarize(version, { dir: DEFAULT_DIR, old: old?.markdown }));
  }
  log(`${version ?? '版の付かない URL'} → ${VERSION}`);
  log(dryRun ? '--dry-run のため書き込んでいません' : 'package.json を書き換えました。npm install（pnpm などなら、そのインストール）のあと、型検査とビルドを実行してください。');
  if (old) log(old.text);
  if (!dryRun) guideNote({ log, warn: log }, cwd);
  return 0;
}

/** 更新したあとに、廃止予定の書き方が自分のコードに残っていれば、直し方と一緒に返す。 */
export function oldCode(cwd: string, target: CheckTarget, deprecations?: readonly Deprecation[]): { text: string; markdown: string } | undefined {
  const { findings } = checkProject(cwd, target, readSources().get('trellislet/src/theme/tokens.css')!, [], deprecations);
  const old = findings.filter(({ rule }) => rule === 'deprecated');
  if (old.length === 0) return undefined;
  const fixes = planFixes(cwd, old);
  const diffs = [...fixes].map(([path, { before, after }]) => ({ path, diff: diffTexts(before, after) }));
  const lines = old.map(({ path, line, message, hint }) => `${path}:${line}  ${message}${hint ? ` → ${hint}` : ''}`);
  const how = fixes.size > 0 ? 'letforge check --fix で直せるもの' : '';
  return {
    text: [`\n廃止予定の書き方が ${old.length} か所あります。次のメジャー版で動かなくなります。`, ...lines.map((line) => `  ${line}`), ...(how ? [`\n${how}:`, ...diffs.map(({ path, diff }) => `${path}\n${diff}`)] : [])].join('\n'),
    markdown: [
      `## 廃止予定の書き方（${old.length} か所）\n\n次のメジャー版で動かなくなります。この PR では直していません。\n`,
      ...lines.map((line) => `- ${line.replaceAll('<', '&lt;')}`),
      ...(how ? [`\n\`letforge check --fix\` で直せるもの：\n\n~~~~diff\n${diffs.map(({ path, diff }) => `# ${path}\n${diff}`).join('\n').slice(0, 6000)}\n~~~~`] : []),
    ].join('\n'),
  };
}

/** 導入済みのファイルを、この CLI の版にそろえる。 */
function update(args: string[], output: Output, render: Render): number {
  const { format: _format, dir: _dir, ...options } = COMMON;
  const { values, positionals } = parse(args, { ...options, summary: { type: 'string' }, conflict: { type: 'boolean', default: false } });
  if (positionals.length > 0) throw new UsageError(`update は導入済みのすべてのファイルが対象です。部品は指定できません: ${positionals.join(' ')}`);
  const directory = openDirectory(values.cwd);
  const packaged = readPackageProject(directory);
  const installed = packaged && packageUrl(directory);
  if (installed) return updatePackage(directory, asTarget(packaged), installed, values.summary, values['dry-run'], output);
  const before = requireProject(directory, values['allow-older']);
  const { cwd, project, presetChanged } = openProject(values);
  const sources = readSources();
  const files = plan(sources, project);
  const dryRun = values['dry-run'];
  const edited = values.force ? [] : inspectFiles(cwd, before).edited.filter((name) => files.has(name) && hash(files.get(name)!) !== before.files[name]);
  const bases = edited.length > 0 ? findBases(cwd, before, edited, plan(sources, before), render) : new Map<string, string>();
  const merge = (name: string, mine: string, next: string) => {
    const base = bases.get(name);
    const merged = base === undefined ? undefined : mergeTexts(mine, base, next);
    return merged?.conflict && !values.conflict ? undefined : merged;
  };
  const result = writeFiles(cwd, project, files, { force: values.force, dryRun, merge });
  output.log(`${before.version ?? '0.18.0 以前'} → ${VERSION}`);
  report(output, cwd, project, result, { dryRun, force: values.force, files, bases });
  singlePresetGuide(output, project, result, presetChanged);
  const old = oldCode(cwd, project);
  if (old) output.log(old.text);
  if (!dryRun && values.summary !== undefined && before.version !== VERSION && result.changed) {
    writeFileSync(resolve(values.summary), 
      summarize(before.version, {
        dir: project.dir,
        merged: result.merged,
        kept: result.behind,
        diff: (name) => (bases.has(name) ? diffTexts(bases.get(name)!, files.get(name)!) : ''),
        old: old?.markdown,
      }),
    );
  }
  if (!dryRun && result.created.length + result.updated.length + result.merged.length > 0) {
    output.log('git diff で変更を確かめ、型検査とビルドを実行してください。');
    guideNote(output, cwd);
    const note = formatterNote(cwd, project);
    if (note) output.log(`\n${note}`);
  }
  return result.behind.length + result.conflicts.length > 0 ? 1 : 0;
}

/** 更新の PR を作る GitHub Actions の設定を置く。 */
function automate(args: string[], output: Output): number {
  const { values, positionals } = parse(args, { force: COMMON.force, 'dry-run': COMMON['dry-run'], cwd: COMMON.cwd });
  if (positionals.length > 0) throw new UsageError(`automate に指定できるのは --force、--dry-run、--cwd です: ${positionals.join(' ')}`);
  const cwd = openDirectory(values.cwd);
  const packaged = readPackageProject(cwd);
  if (packaged && !packageUrl(cwd)) {
    throw new UsageError('automate は、コピーか Letforge の URL で入れたプロジェクトのためのコマンドです。npm の版で入れたものは、Dependabot で更新できます');
  }
  const plan = automation(cwd, packaged ? null : requireProject(cwd, true));
  const { path } = plan;
  if (values['dry-run']) {
    output.log(`${path}（--dry-run のため書き込んでいません）\n\n${plan.text}`);
    return 0;
  }
  const result = writeAutomation(plan, values.force);
  if (result === 'kept') {
    output.warn(`内容が違うため残しました: ${path}（作り直すには --force）`);
    return 1;
  }
  output.log(`${path}：${{ created: '作成しました', updated: '更新しました', same: '変更はありません' }[result]}。週に 1 度、新しい版が出ていれば PR を作ります。`);
  if (plan.checks.length === 0) output.warn('package.json に typecheck・build・test がないので、更新後の検査は行いません。');
  else output.log(`更新後に実行する検査: ${plan.checks.join('、')}（${plan.checkDir === '.' ? 'リポジトリの一番上の' : `${plan.checkDir} の `}package.json）。普段の CI で先に行う準備があれば、「検査する」の前に足してください。`);
  output.log(`
使い始めるには:

  1. GitHub の Settings → Actions → General で「Allow GitHub Actions to create and approve pull requests」にチェックを入れる
  2. このファイルをコミットし、既定のブランチに入れる
  3. Actions の「${plan.name}」で「Run workflow」を押し、動くことを確かめる

説明: https://github.com/Nagatani/Letforge/blob/main/docs/update.md`);
  return 0;
}

/** 部品などを外し、使わなくなったファイルを消す。 */
function remove(args: string[], output: Output): number {
  const { values, positionals } = parse(args, {
    icons: { type: 'string' },
    animations: { type: 'string' },
    sound: { type: 'boolean', default: false },
    motion: { type: 'boolean', default: false },
    inspector: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    'allow-older': { type: 'boolean', default: false },
    cwd: { type: 'string' },
  });
  const cwd = openDirectory(values.cwd);
  const project = requireProject(cwd, values['allow-older']);
  const names = [...new Set(positionals.map((name) => componentName(name) ?? name))];
  const icons = split(values.icons);
  const animations = split(values.animations);
  if (names.length + icons.length + animations.length === 0 && !values.sound && !values.motion && !values.inspector) {
    throw new UsageError('外すものを指定してください。例: letforge remove card（導入済みの一覧: letforge status）');
  }
  const absent = [
    ...names.filter((name) => !Object.hasOwn(project.components, name)),
    ...icons.filter((name) => !project.icons.includes(name)),
    ...animations.filter((name) => !project.animations.includes(name)),
  ];
  if (absent.length > 0) throw new UsageError(`入っていません: ${absent.join(', ')}\n導入済みの一覧: letforge status`);

  const next: Project = {
    ...project,
    components: Object.fromEntries(Object.entries(project.components).filter(([name]) => !names.includes(name))),
    icons: project.icons.filter((name) => !icons.includes(name)),
    animations: project.animations.filter((name) => !animations.includes(name)),
    sound: project.sound && !values.sound,
    motion: project.motion && !values.motion,
    inspector: project.inspector && !values.inspector,
  };
  const sources = readSources();
  const files = plan(sources, next);
  const dryRun = values['dry-run'];
  // 今回の変更で要らなくなったものだけを消す。以前から残っているものには触れない
  const { deleted, kept, project: cleaned } = deleteFiles(cwd, next, [...plan(sources, project).keys()].filter((name) => !files.has(name)), { dryRun });
  for (const name of deleted) output.log(`  削除 ${next.dir}/${name}`);
  for (const name of kept) output.warn(`編集済みのため消していません: ${next.dir}/${name}（要らなければ、自分で消してください）`);
  const result = writeFiles(cwd, cleaned, files, { dryRun });
  report(output, cwd, next, result, { dryRun, force: false, files });
  const shared = names.filter((name) =>
    files.has(next.format === 'wc' ? `web-components/${elementName(name as ComponentName)}.ts` : `${next.format === 'react-layer' ? 'react-layer' : 'components'}/${pascal(name)}.tsx`),
  );
  if (shared.length > 0) output.log(`ほかの部品が中で使っているため、ファイルは残ります: ${shared.join(', ')}`);

  const found = usages(cwd, next, { components: names, icons, animations });
  if (found.length > 0) {
    output.warn('\nまだ使っている場所があります。直してください:');
    for (const { path, names: used } of found) output.warn(`  ${path}（${used.join(', ')}）`);
  }
  if (!dryRun) guideNote(output, cwd);
  return result.kept.length + kept.length > 0 ? 1 : 0;
}

/** 導入済みの内容と、書き出したファイルの状態を表示する。 */
function status(args: string[], { log }: Output): number {
  const { values, positionals } = parse(args, { json: { type: 'boolean', default: false }, cwd: { type: 'string' } });
  if (positionals.length > 0) throw new UsageError(`status に部品は指定できません: ${positionals.join(' ')}`);
  const cwd = openDirectory(values.cwd);
  const project = requireProject(cwd, true);
  const { edited, missing } = inspectFiles(cwd, project);
  const { files: _files, skipped: _skipped, check: _check, version, ...installed } = project;
  if (values.json) {
    log(JSON.stringify({ cli: VERSION, version: version ?? null, ...installed, edited, missing }, null, 2));
    return 0;
  }
  const names = Object.keys(project.components);
  const silent = unwired(project, names, 'sound');
  const state = !version ? '0.18.0 以前' : version;
  const advice = version && isNewer(version) ? '（この CLI のほうが古い）' : version === VERSION ? '' : '（letforge update で更新できる）';
  log(`CLI の版        ${VERSION}`);
  log(`導入済みの版    ${state}${advice}`);
  log(`形式            ${project.format}`);
  log(`書き出し先      ${project.dir}`);
  log(`最初のテーマ    ${project.preset}${project.theme === undefined ? '' : ` を元にした ${project.theme}`}${project.singlePreset ? '（固定）' : ''}`);
  if (project.storageKey) log(`設定の保存      ${project.storageKey}`);
  log(`部品（${names.length}）      ${names.sort().join(', ') || 'なし'}`);
  log(`効果音          ${project.sound ? 'あり' : 'なし'}${project.sound && silent.length > 0 ? `（付いていない部品: ${silent.join(', ')}）` : ''}`);
  log(`アイコン        ${project.icons.join(', ') || 'なし'}`);
  log(`アニメーション  ${project.animations.join(', ') || 'なし'}`);
  log(`動き            ${project.motion ? 'あり' : 'なし'}`);
  log(`校正パネル      ${project.inspector ? 'あり' : 'なし'}`);
  for (const [title, list] of [['編集したファイル', edited], ['見つからないファイル（letforge update で戻る）', missing]] as const) {
    if (list.length === 0) continue;
    log(`\n${title}（${list.length}）`);
    for (const name of list) log(`  ${project.dir}/${name}`);
  }
  return 0;
}

/** `add` の引数を解釈する。コマンドビルダーのテストからも使う。 */
export function parseAdd(args: string[]) {
  const { values, positionals } = parse(args, {
    ...COMMON,
    'with-sound': { type: 'boolean', default: false },
    'with-icons': { type: 'boolean', default: false },
    icons: { type: 'string' },
    animations: { type: 'string' },
    'with-motion': { type: 'boolean', default: false },
    'with-inspector': { type: 'boolean', default: false },
    templates: { type: 'string' },
    all: { type: 'boolean', default: false },
  });
  const unknown = positionals.filter((name) => !componentName(name));
  if (unknown.length > 0) {
    const known = [...iconCatalog, ...animationCatalog, ...TEMPLATES].map(({ name }) => name);
    const spaced = ['icons', 'animations', 'templates'].some((key) => (values as Record<string, unknown>)[key]) && unknown.some((name) => known.includes(name.replaceAll(',', '')));
    throw new UsageError(
      `部品が見つかりません: ${unknown.join(', ')}${similar(unknown, COMPONENT_NAMES)}${spaced ? '\nカンマの前後に空白を入れず、--icons trash,bell のように書いてください' : ''}\n使える名前: ${COMPONENT_NAMES.join(', ')}`,
    );
  }
  const extraIcons = split(values.icons);
  const animations = split(values.animations);
  const motion = values['with-motion'];
  const inspector = values['with-inspector'];
  const templates = [...new Set(split(values.templates))];
  const unknownTemplates = templates.filter((name) => !TEMPLATES.some((item) => item.name === name));
  if (unknownTemplates.length > 0) {
    throw new UsageError(`ひな形が見つかりません: ${unknownTemplates.join(', ')}\n使える名前: ${TEMPLATES.map(({ name }) => name).join(', ')}`);
  }
  const components = [...new Set(positionals.map((name) => componentName(name)!))];
  if (!values.all && components.length === 0 && extraIcons.length === 0 && animations.length === 0 && !motion && !inspector && templates.length === 0) {
    throw new UsageError('部品を指定してください。例: letforge add button modal（すべてなら --all）');
  }
  const request: AddRequest = { components, sound: values['with-sound'], icons: values['with-icons'], extraIcons, animations, motion, inspector };
  return { values, request, templates };
}

/** パッケージで使うプロジェクトへの `add`。部品はすべて入っているので、置くのは画面のひな形だけ。 */
function addToPackage(cwd: string, { elements }: PackageProject, { values, request, templates }: ReturnType<typeof parseAdd>, output: Output): number {
  const names = values.all ? COMPONENT_NAMES : request.components;
  if (templates.length === 0 || names.length + request.extraIcons.length + request.animations.length > 0) {
    const example = names[0] ? pascal(names[0]) : 'Button';
    throw new UsageError(
      elements
        ? `${PACKAGE_UPDATE}部品もアイコンも、追加しなくてもすべて使えます`
        : `${PACKAGE_UPDATE}追加しなくても、すべての部品を読み込めます。\n\n  import { ${example === 'Toast' ? 'ToastProvider, useToast' : example} } from 'letforge/react';\n  import { TrashIcon } from 'letforge/icons';\n\n中身を書き換えたい部品だけ、letforge eject ${names[0] ?? 'button'} で取り出してください`,
    );
  }
  if (elements) throw new UsageError('画面のひな形は React 版だけにあります');
  const dryRun = values['dry-run'];
  const placed = writeTemplates(cwd, DEFAULT_DIR, templates, readSources(), { force: values.force, dryRun, useClient: values['use-client'] || usesServerComponents(cwd), library: 'letforge/react' });
  for (const path of placed.created) output.log(`  ひな形 ${path}`);
  for (const path of placed.updated) output.log(`  ひな形を上書き ${path}`);
  for (const path of placed.kept) output.warn(`既にあるため残しました: ${path}（上書きするには --force）`);
  if (dryRun) output.log('--dry-run のため書き込んでいません');
  else output.log(templateGuide('letforge/react', DEFAULT_DIR, TEMPLATES.find(({ name }) => templates.includes(name))!.file));
  return placed.kept.length > 0 ? 1 : 0;
}

/** パッケージの部品を、自分のファイルとして取り出す。 */
function runEject(args: string[], output: Output): number {
  const { values, positionals } = parse(args, { force: COMMON.force, 'dry-run': COMMON['dry-run'], cwd: COMMON.cwd });
  const unknown = positionals.filter((name) => !componentName(name));
  if (unknown.length > 0) throw new UsageError(`部品が見つかりません: ${unknown.join(', ')}${similar(unknown, COMPONENT_NAMES)}\n使える名前: ${COMPONENT_NAMES.join(', ')}`);
  if (positionals.length === 0) throw new UsageError('取り出す部品を指定してください。例: letforge eject card');
  const cwd = openDirectory(values.cwd);
  const project = readPackageProject(cwd);
  if (!project) {
    throw new UsageError('eject は、letforge をパッケージとして使うプロジェクト（package.json の dependencies にあるもの）のためのコマンドです。\nコピーで使うなら letforge add を実行してください');
  }
  if (project.elements) throw new UsageError('eject は React 版だけで使えます。Web Components 版の見た目は、CSS 変数で変えてください（一覧: letforge list components --wc）');
  const sources = readSources();
  const dryRun = values['dry-run'];
  const names = [...new Set(positionals.map((name) => componentName(name)!))];
  const parts = names.map((name) => eject(sources, name, usesServerComponents(cwd)));
  const result = writeEjected(cwd, new Map(parts.flatMap(({ files }) => [...files])), { force: values.force, dryRun });
  for (const path of result.created) output.log(`  追加 ${path}`);
  for (const path of result.updated) output.log(`  上書き ${path}`);
  for (const path of result.kept) output.warn(`既にあるため残しました: ${path}（上書きするには --force）`);
  if (dryRun) output.log('--dry-run のため書き込んでいません');
  else {
    output.log('\n使う場所の読み込み先を、取り出したファイルに変えてください:\n');
    for (const { entry, values: exported } of parts) output.log(`  import { ${exported.join(', ')} } from './${DEFAULT_DIR.replace(/^src\//, '')}/${entry}';`);
    output.log('\n取り出した部品は自分のファイルです。letforge を更新しても変わりません。ほかの部品の中で使われている分は、パッケージのままです。');
  }
  return result.kept.length > 0 ? 1 : 0;
}

/** コピーで使っているプロジェクトを、パッケージに切り替える。 */
function migrate(args: string[], output: Output): number {
  const { values, positionals } = parse(args, { force: COMMON.force, 'dry-run': COMMON['dry-run'], cwd: COMMON.cwd });
  if (positionals.length > 0) throw new UsageError(`migrate に部品は指定できません: ${positionals.join(' ')}`);
  const cwd = openDirectory(values.cwd);
  if (readPackageProject(cwd)) {
    output.log('すでに letforge パッケージを使っています。');
    return 0;
  }
  const project = requireProject(cwd);
  if (!dependsOnPackage(cwd)) throw new UsageError(`先に npm install ${releaseUrl(VERSION)} を実行してください`);
  if (project.version !== VERSION) {
    throw new UsageError(`コピーしたファイルは ${project.version ?? '0.18.0 以前'}、この CLI は ${VERSION} です。\n先に letforge update で版をそろえ、動くことを確かめてください`);
  }
  const plan = planMigration(cwd, project);
  const { dir } = project;
  if (plan.blocked.length > 0 && !values.force) {
    output.warn('次のファイルの変更は、パッケージに引き継げません。何も書き換えていません。');
    for (const path of plan.blocked) output.warn(`  ${dir}/${path}`);
    output.warn('\nトークンの上書きなら、自分の CSS に移してください。変更を捨てて進めるなら --force を付けます。');
    return 1;
  }
  if (!values['dry-run']) applyMigration(cwd, project, plan);
  output.log(`${dir} のコピー（${plan.remove.length} ファイル）を、パッケージを読み込む ${plan.files.size} ファイルに置き換え${values['dry-run'] ? 'ます（--dry-run のため書き込んでいません）' : 'ました'}`);
  for (const name of plan.ejected) output.log(`  編集した部品を残しました: ${dir}/${pascal(name)}.tsx（自分のファイルになり、更新では変わりません）`);
  if (plan.broken.length > 0) {
    output.warn('\n次の読み込みは直してください。部品・型・アイコンは、書き出し先の入口か letforge/… から読み込めます:');
    for (const { path, specifier } of plan.broken) output.warn(`  ${path}（${specifier}）`);
  }
  output.log('\n型検査とビルドを実行し、画面を見てください。次の点が変わります:');
  if (project.format === 'react-modules') output.log('- 部品の CSS が @layer に入ります。レイヤーの外に書いた CSS は、すべて部品に勝ちます');
  if (project.format !== 'wc' && project.sound) output.log('- 音に対応した部品は、すべて鳴ります。鳴らさない部品には sound={false} を付けます');
  if (project.singlePreset) output.log('- テーマを 1 つに絞る指定（--single-preset）はなくなり、すべてのテーマが入ります');
  return plan.broken.length > 0 ? 1 : 0;
}

function add(args: string[], output: Output): number {
  const parsed = parseAdd(args);
  const { values, request, templates } = parsed;
  const packaged = readPackageProject(openDirectory(values.cwd));
  if (packaged) return addToPackage(openDirectory(values.cwd), packaged, parsed, output);
  const { cwd, project, isNew, lost, presetChanged } = openProject(values);
  const sources = readSources();
  if (templates.length > 0 && project.format === 'wc') {
    throw new UsageError('画面のひな形は React 版だけにあります。--format react-modules か react-layer で使ってください');
  }
  const screens = TEMPLATES.filter(({ name }) => templates.includes(name));
  const components = values.all
    ? COMPONENT_NAMES
    : [...new Set([...request.components, ...screens.flatMap(({ file }) => templateComponents(sources, file))])];
  checkAssets({ icons: request.extraIcons, animations: request.animations });

  const next: Project = { ...project, ...merge(project, { ...request, components }) };
  const dryRun = values['dry-run'];
  const files = plan(sources, next);
  // --force は、このコマンドに書いたものだけに効かせる。共通のファイルや、ほかの部品の変更は消さない
  const force = values.force && ownedBy({ ...request, components: values.all ? COMPONENT_NAMES : request.components });
  const result = writeFiles(cwd, next, files, { force, dryRun });
  report(output, cwd, next, result, { dryRun, force: values.force, files });
  const placed = writeTemplates(cwd, next.dir, templates, sources, { force: values.force, dryRun, useClient: next.useClient === true });
  for (const path of placed.created) output.log(`  ひな形 ${path}`);
  for (const path of placed.updated) output.log(`  ひな形を上書き ${path}`);
  for (const path of placed.kept) output.warn(`既にあるため残しました: ${path}（上書きするには --force）`);
  singlePresetGuide(output, next, result, presetChanged);
  for (const [kind, title, flag] of [['sound', '効果音', '--with-sound'], ['icons', 'アイコン', '--with-icons']] as const) {
    // 付けた部品以外が無音のままなこと、または、いま足した部品に付いていないことを知らせる
    const names = unwired(next, request[kind] ? Object.keys(next.components) : components, kind);
    if (next.format !== 'wc' && (kind === 'sound' ? next.sound : request.icons) && names.length > 0) {
      output.log(`${title}が付いていない部品: ${names.join(', ')}\n  付けるなら: letforge add ${names.join(' ')} ${flag}\n`);
    }
  }
  if (!dryRun) {
    if (isNew) output.log(initGuide(next));
    if (request.inspector) output.log(inspectorGuide(next));
    if (screens.length > 0) output.log(templateGuide(importPath(next), next.dir, screens[0]!.file));
    else if (components.length > 0) {
      if (next.format === 'wc') {
        const first = components[0]!;
        const tag = componentName(first);
        const wcInfo = tag ? describe(sources).components.find((item) => item.name === tag)?.wc : undefined;
        if (wcInfo) {
          output.log(
            `TypeScript で型を使う場合は次のように読み込めます:\n\n  import type { ${wcInfo.className} } from '${importPath(next)}/web-components/${wcInfo.tag}';\n`,
          );
          output.log(editorGuide(next));
        }
      } else {
        const names = components.slice(0, 3).map((name) => (name === 'toast' ? 'ToastProvider, useToast' : pascal(name)));
        output.log(`使う場所で読み込めます:\n\n  import { ${names.join(', ')} } from '${importPath(next)}';\n`);
      }
    }
  }
  if (isNew && !dryRun) newProjectNotes(output, cwd, next, lost);
  return result.kept.length + placed.kept.length > 0 ? 1 : 0;
}

/** 全角を 2 桁と数えて、右側を空白で埋める。 */
function pad(text: string, width: number): string {
  const used = [...text].reduce((sum, char) => sum + (/[\u3000-\u9fff\uff00-\uff60]/.test(char) ? 2 : 1), 0);
  return text + ' '.repeat(Math.max(1, width - used));
}

function list(args: string[], { log }: Output): number {
  const { values, positionals } = parse(args, {
    json: { type: 'boolean', default: false },
    wc: { type: 'boolean', default: false },
  });
  const kinds = ['components', 'icons', 'sounds', 'animations', 'motions', 'templates', 'rules'] as const;
  const kind = oneOf('種類', positionals[0], kinds);
  const catalog = describe(readSources());
  if (values.json) {
    log(JSON.stringify(kind ? catalog[kind] : catalog, null, 2));
    return 0;
  }
  if (!kind || kind === 'components') {
    log(`部品（${catalog.components.length}）\n`);
    for (const { name, label, status, sounds, icons, wc } of catalog.components) {
      log(`  ${pad(name, 18)}${label}${status === 'stable' ? '' : `（${MATURITY_LABELS[status]}）`}`);
      if (sounds.length > 0) log(`  ${' '.repeat(18)}音: ${sounds.join(', ')}`);
      if (icons.length > 0) log(`  ${' '.repeat(18)}アイコン: ${icons.join(', ')}`);
      if (wc && values.wc) {
        log(`  ${' '.repeat(18)}WC: <${wc.tag}> (${wc.className})`);
        if (wc.props.length > 0) log(`  ${' '.repeat(18)}props: ${wc.props.join(', ')}`);
        if (wc.events.length > 0) log(`  ${' '.repeat(18)}イベント: ${wc.events.join(' | ')}`);
        if (wc.slots.length > 0) log(`  ${' '.repeat(18)}スロット: ${wc.slots.join(', ')}`);
        if (wc.cssVars.length > 0) log(`  ${' '.repeat(18)}CSS 変数: ${wc.cssVars.join(', ')}`);
      } else if (wc) {
        const parts = [`<${wc.tag}>`, wc.className];
        if (wc.events.length > 0) parts.push(`イベント: ${wc.events.map((e) => e.split(' ')[0]).join(', ')}`);
        log(`  ${' '.repeat(18)}WC: ${parts.join(' / ')}`);
      }
    }
    log('');
  }
  for (const [key, title] of [['icons', 'アイコン'], ['sounds', '効果音'], ['animations', 'アニメーション'], ['motions', '動きのプリセット'], ['templates', '画面のひな形'], ['rules', 'デザインの規則']] as const) {
    if (kind && kind !== key) continue;
    log(`${title}（${catalog[key].length}）\n`);
    for (const item of catalog[key]) {
      const level = 'level' in item ? `${LEVELS[item.level]}  ` : '';
      log(`  ${pad(item.name, 20)}${level}${item.label}`);
    }
    log('');
  }
  return 0;
}

function namesOf(inputs: readonly string[]): ComponentName[] {
  return inputs.map((input) => {
    const name = componentName(input);
    if (!name) throw new UsageError(`部品が見つかりません: ${input}${similar([input], COMPONENT_NAMES)}\n一覧: letforge list components`);
    return name;
  });
}

function show(args: string[], { log }: Output): number {
  const { values, positionals } = parse(args, { json: { type: 'boolean', default: false }, react: { type: 'boolean', default: false }, wc: { type: 'boolean', default: false }, cwd: { type: 'string' } });
  if (positionals.length === 0) throw new UsageError('部品の名前を指定してください。例: letforge show button\n一覧: letforge list components');
  const specs = specsOf(readSources(), namesOf(positionals));
  if (values.json) {
    log(JSON.stringify(specs.length === 1 ? specs[0] : specs, null, 2));
    return 0;
  }
  const view = values.react === values.wc ? (values.react ? 'both' : viewOf(openDirectory(values.cwd))) : values.wc ? 'wc' : 'react';
  log(specs.map((spec) => renderSpec(spec, view)).join('\n---\n\n'));
  return 0;
}

/** プロジェクトで使っている形式。分からなければ両方。 */
function viewOf(cwd: string): View {
  const packaged = readPackageProject(cwd);
  if (packaged) return packaged.elements ? 'wc' : 'react';
  const project = readProject(cwd);
  return project ? (project.format === 'wc' ? 'wc' : 'react') : 'both';
}

/** MCP の道具。どれも、同じ名前のコマンドと同じ結果を返す。 */
export function mcpTools(cwd: string): McpTool[] {
  const capture = (command: (args: string[], output: Output) => number, args: string[]) => {
    const lines: string[] = [];
    const push = (text: string) => void lines.push(text);
    command([...args, '--cwd', cwd], { log: push, warn: push });
    return lines.join('\n');
  };
  const strings = (value: unknown, name: string): string[] => {
    if (value === undefined) return [];
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && !item.startsWith('-'))) throw new UsageError(`${name} は、文字の配列で渡してください`);
    return value as string[];
  };
  const list = (description: string) => ({ type: 'array', items: { type: 'string' }, description });
  return [
    { name: 'list_components', description: '部品の名前と、使う場面の一覧。', inputSchema: { type: 'object', properties: {} }, run: () => specsOf(readSources(), COMPONENT_NAMES).map(({ name, label, use, summary }) => `- ${name}（${label}）：${use ?? summary}`).join('\n') },
    {
      name: 'show_component',
      description: '部品の props・イベント・見本・使い分け。使う部品だけを指定する。',
      inputSchema: { type: 'object', properties: { names: { ...list('部品の名前。例: ["button", "text-input"]'), minItems: 1 } }, required: ['names'] },
      run: ({ names }) => capture(show, strings(names, 'names')),
    },
    {
      name: 'guide',
      description: '画面を作るときの規則、言葉の使い方、トークン、部品の選び方。',
      inputSchema: { type: 'object', properties: {} },
      run: () => (readPackageProject(cwd) || readProject(cwd) ? capture(guide, []) : llmsFiles(readSources()).get('llms/guide.md')!),
    },
    {
      name: 'check',
      description: 'プロジェクトの画面が、デザインの規則に沿っているか調べる。ファイルは変えない。',
      inputSchema: { type: 'object', properties: { paths: list('調べるファイルかフォルダ。省くと全体') } },
      run: ({ paths }) => capture(runCheck, strings(paths, 'paths')),
    },
  ];
}

function mcp(args: string[]): number {
  const { values } = parse(args, { cwd: { type: 'string' } });
  serve(mcpTools(openDirectory(values.cwd)));
  return 0;
}

function openDirectory(cwd = '.'): string {
  const path = resolve(cwd);
  if (!existsSync(path) || !statSync(path).isDirectory()) throw new UsageError(`フォルダがありません: ${path}`);
  return path;
}

/** 古い版では、規則や指示の内容も古い。止めずに知らせる。 */
function warnOlder({ warn }: Output, project: Project | null) {
  if (project?.version && isNewer(project.version)) {
    warn(`この CLI は ${VERSION} で、プロジェクトの ${project.version} より古い版です。${HOW_TO_RENEW}`);
  }
}

/** パッケージで使うときも、コピーで使うときと同じ検査と指示書を使えるようにする。 */
function asTarget({ elements, preset, check }: PackageProject): CheckTarget {
  return {
    dir: DEFAULT_DIR,
    format: elements ? 'wc' : 'react-layer',
    preset,
    packaged: true,
    components: Object.fromEntries(COMPONENT_NAMES.map((name) => [name, { wired: true }])),
    ...(check && { check }),
  };
}

/** リポジトリの最上位から見た、プロジェクトの場所。末尾に / を付ける。 */
function repositoryPrefix(cwd: string): string {
  let root = cwd;
  while (!existsSync(join(root, '.git'))) {
    if (dirname(root) === root) return '';
    root = dirname(root);
  }
  const path = relative(root, cwd).replaceAll('\\', '/');
  return path && `${path}/`;
}

function runCheck(args: string[], output: Output): number {
  const { log } = output;
  const { values, positionals } = parse(args, {
    strict: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    format: { type: 'string' },
    fix: { type: 'boolean', default: false },
    near: { type: 'boolean', default: false },
    baseline: { type: 'boolean', default: false },
    'dry-run': COMMON['dry-run'],
    cwd: { type: 'string' },
  });
  const format = oneOf('形式', values.format, ['text', 'json', 'compact', 'github', 'sarif'] as const) ?? (values.json ? 'json' : 'text');
  if (values.near && !values.fix) throw new UsageError('--near は --fix と一緒に使います');
  if (values['dry-run'] && !values.fix) throw new UsageError('check の --dry-run は --fix と一緒に使います');
  if (values.baseline && (values.fix || positionals.length > 0)) throw new UsageError('--baseline は、プロジェクト全体の今の指摘を記録します。パスや --fix とは一緒に使えません');
  const cwd = openDirectory(values.cwd);
  const packaged = readPackageProject(cwd);
  const project = packaged ? null : readProject(cwd);
  warnOlder(output, project);
  const inspect = () => checkProject(cwd, packaged ? asTarget(packaged) : project, readSources().get('trellislet/src/theme/tokens.css')!, positionals);
  let found = inspect();
  // 何も調べていないのに、合格に見えないようにする
  if (found.checked === 0) {
    log(formatFindings(found));
    return 2;
  }
  if (values.baseline) {
    writeBaseline(cwd, found.findings);
    log(`今ある ${found.findings.length} 件を ${BASELINE_FILE} に記録しました。次からは、新しく増えた指摘だけを知らせます。コミットしてください。`);
    return 0;
  }
  if (values.fix) {
    const fixes = planFixes(cwd, found.findings, values.near);
    // 結果を機械が読むときに、混ざらないようにする
    const say = format === 'text' ? log : output.warn;
    if (values['dry-run']) {
      for (const [path, { before, after }] of fixes) say(`${path}\n${diffTexts(before, after)}\n`);
      say(`${fixes.size} ファイルを直せます。--dry-run のため書き込んでいません\n`);
    } else {
      writeFixes(cwd, fixes);
      for (const path of fixes.keys()) say(`直しました: ${path}`);
      say(fixes.size > 0 ? '画面を開いて、見た目を確かめてください。\n' : '自動で直せるものはありませんでした。\n');
      found = inspect();
    }
  }
  const result = withoutKnown(cwd, found);
  const show = { text: () => formatFindings(result), json: () => JSON.stringify(result, null, 2), compact: () => formatCompact(result), github: () => formatGithub(result, repositoryPrefix(cwd)), sarif: () => formatSarif(result, repositoryPrefix(cwd)) };
  log(show[format]());
  return result.findings.some(({ level }) => values.strict || level === 'error') ? 1 : 0;
}

function guide(args: string[], output: Output): number {
  const { log } = output;
  const { values, positionals } = parse(args, { write: { type: 'string' }, checklist: { type: 'boolean', default: false }, cwd: { type: 'string' } });
  if (positionals.length > 0) throw new UsageError(`書き込み先は --write で指定してください。例: letforge guide --write ${positionals[0]}`);
  const cwd = openDirectory(values.cwd);
  if (values.checklist) {
    // 確かめた結果を書き込むファイルなので、上書きしない
    if (values.write !== undefined) throw new UsageError('--checklist は、ファイルに書き込めません。結果を書き足すものなので、letforge guide --checklist > accessibility.md のように新しいファイルへ出力してください');
    log(renderChecklist().trimEnd());
    return 0;
  }
  const packaged = readPackageProject(cwd);
  const project = packaged ? null : requireProject(cwd, true);
  warnOlder(output, project);
  const text = packaged ? guideFor(asTarget(packaged), 'npx letforge') : guideFor(project!, `npx ${LATEST}`);
  if (values.write === undefined) {
    log(text);
    return 0;
  }
  const done = { created: '作成しました', updated: '更新しました', same: '変更はありません' }[writeGuide(cwd, values.write, text)];
  log(`${values.write}：${done}。部品を足したあとは、もう一度実行すると一覧が新しくなります。`);
  return 0;
}

function runTokens(args: string[], output: Output): number {
  const { values, positionals } = parse(args, { format: { type: 'string' }, preset: { type: 'string' }, theme: { type: 'string' }, mode: { type: 'string' }, write: { type: 'string' }, cwd: { type: 'string' } });
  if (positionals.length > 0) throw new UsageError(`書き込み先は --write で指定してください。例: letforge tokens --write ${positionals[0]}`);
  const cwd = openDirectory(values.cwd);
  const format = oneOf('--format', values.format, [...TOKEN_FORMATS, 'css']) ?? 'dtcg';
  const mode = oneOf('--mode', values.mode, MODES);
  const packaged = readPackageProject(cwd);
  // プロジェクトの中では、置いてあるファイルを使う。自分で変えた色も含まれる
  const project = packaged ? null : loadProject(cwd, true);
  const installed = project && join(cwd, project.dir, 'theme/tokens.css');
  const original = installed && existsSync(installed) ? readFileSync(installed, 'utf8') : readSources().get('trellislet/src/theme/tokens.css')!;
  const brand = values.theme === undefined ? undefined : parseTheme(values.theme);
  const overlay = brand && brandCss(original, brand, { single: project?.singlePreset === true });
  const css = overlay ? `${original}\n${overlay}` : original;
  const preset = brand?.base ?? packaged?.preset ?? project?.preset ?? 'minimal';

  if (format === 'css') {
    if (!brand) throw new UsageError(`--format css には --theme <コード> が要ります。コードは ${THEME_PAGE} で作れます`);
    if (values.write === undefined) {
      output.log(overlay!);
      return 0;
    }
    const dir = checkDir(cwd, values.write);
    mkdirSync(join(cwd, dir), { recursive: true });
    writeFileSync(join(cwd, dir, 'brand.css'), overlay!);
    output.log(`${dir}/brand.css に書き込みました。Letforge の CSS のあとに読み込み、最初の設定を ${literal(brandSettings(brand))} にしてください。`);
    return 0;
  }
  const themes = themesIn(css, preset);
  const theme = oneOf('--preset', values.preset, themes);

  if (values.write === undefined) {
    output.log(JSON.stringify(exportTokens(css, { theme: theme ?? (themes.includes(preset) ? preset : themes[0]!), mode: mode ?? 'light', format }), null, 2));
    return 0;
  }
  const dir = checkDir(cwd, values.write);
  const files = tokenFiles(css, theme ? [theme] : brand ? [brand.base] : themes, mode ? [mode] : MODES, format);
  mkdirSync(join(cwd, dir), { recursive: true });
  for (const [name, text] of files) writeFileSync(join(cwd, dir, name), text);
  output.log(`${dir} に ${files.size} ファイルを書き込みました。原本は tokens.css です。色を変えたら、もう一度実行してください。`);
  return 0;
}

/** CLI の本体。終了コードを返す。 */
export function run(argv: string[], output: Output, render: Render = renderRelease): number {
  const [command, ...args] = argv;
  const commands: Record<string, (args: string[], output: Output) => number> = { init, add, update: (rest, out) => update(rest, out, render), automate, remove, status, list, show, check: runCheck, guide, mcp, tokens: runTokens, eject: runEject, migrate };
  try {
    if (command === '--version' || command === '-v' || command === 'version') {
      output.log(VERSION);
      return 0;
    }
    if (!command || command === 'help' || argv.includes('--help') || argv.includes('-h')) {
      output.log(HELP);
      return 0;
    }
    if (!Object.hasOwn(commands, command)) {
      throw new UsageError(`コマンドが見つかりません: ${command}${similar([command], Object.keys(commands))}\n使えるコマンド: ${Object.keys(commands).join(', ')}`);
    }
    return commands[command]!(args, output);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    output.warn(error.message);
    return 2;
  }
}
