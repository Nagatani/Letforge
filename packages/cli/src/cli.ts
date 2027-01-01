import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import { animationCatalog, iconCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { TEMPLATES } from '../../trellislet/src/templates/catalog.ts';
import type { ComponentName } from '../../kit/src/core/components.ts';
import { PRESET_NAMES, type PresetName } from '../../kit/src/core/presets.ts';
import { checkProject, formatFindings, guideFor, LEVELS, writeGuide } from './check.ts';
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
  usesServerComponents,
} from './notes.ts';
import { merge, plan, type AddRequest } from './plan.ts';
import {
  checkDir,
  CONFIG_FILE,
  createProject,
  DEFAULT_DIR,
  deleteFiles,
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
import { templateComponents, templatesDir, writeTemplates } from './templates.ts';
import { isNewer, VERSION } from './version.ts';

const HELP = `letforge — UI・アイコン・効果音を、必要な分だけプロジェクトへコピーする

使い方
  letforge init                    共通のファイル（theme/、テーマの切り替え）を置く
  letforge add <部品...>           部品をコピーする。例: letforge add button modal --with-sound
  letforge update                  導入済みのファイルを、この CLI の版に更新する
  letforge remove <部品...>        部品を外し、使わなくなったファイルを消す
  letforge status                  導入済みの内容と、編集したファイルを表示する
  letforge list [種類]             一覧を表示する。種類: components / icons / sounds / animations / motions / templates / rules
  letforge check [パス...]         自分の画面が、デザインの規則に沿っているか調べる
  letforge guide                   規則と部品の使い分けを、AI や人に渡す指示書として出力する
  letforge --version               CLI の版を表示する

init と add
  --format <形式>    ${FORMATS.join(' | ')}（既定は react-modules）
  --dir <フォルダ>   書き出し先（既定は ${DEFAULT_DIR}）
  --preset <名前>    ${PRESET_NAMES.join(' | ')}（既定は minimal）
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

update（--force、--dry-run、--cwd、--preset、--single-preset、--storage-key、--use-client も使える）
  --force            編集済みのファイルも、すべて上書きする

remove（--dry-run、--cwd も使える）
  --icons <名前,...> --animations <名前,...>
                     アイコンやアニメーションを外す
  --sound --motion --inspector
                     効果音・動きのプリセット・校正パネルを外す

list
  --wc               Web Components 版の props・イベント・スロット・CSS 変数も表示する
  --json             JSON で出力する

どのコマンドも、letforge.json より古い CLI では止まる。承知の上で使うには --allow-older

check
  --strict           「推奨」の指摘だけでも、終了コードを 1 にする
  --json             JSON で出力する

guide
  --write <ファイル> AGENTS.md などに書き込む。印で囲んだ範囲だけを書き換える
`;

const COMMON = {
  format: { type: 'string' },
  dir: { type: 'string' },
  preset: { type: 'string' },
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

function requireProject(cwd: string, allowOlder = false): Project {
  const project = loadProject(cwd, allowOlder);
  if (!project) throw new UsageError(`${CONFIG_FILE} がありません: ${cwd}\n先に letforge init か add を実行してください`);
  return project;
}

/** 既存の設定を読むか、なければ指定に沿って新しく用意する。 */
function openProject(values: CommonValues): { cwd: string; project: Project; isNew: boolean; lost: boolean; presetChanged: boolean } {
  const cwd = openDirectory(values.cwd);
  const format = oneOf<Format>('--format', values.format, FORMATS);
  const preset = oneOf<PresetName>('--preset', values.preset, PRESET_NAMES);
  const dir = values.dir === undefined ? undefined : checkDir(cwd, values.dir);
  const singlePreset = values['single-preset'] === true;
  const storageKey = values['storage-key'];
  if (storageKey !== undefined && !isStorageKey(storageKey)) {
    throw new UsageError(`--storage-key に使えるのは、半角の英数字と . _ : - です: ${storageKey}`);
  }
  const existing = loadProject(cwd, values['allow-older']);
  const useClient = values['use-client'] || (existing?.useClient ?? usesServerComponents(cwd));
  if (!existing) {
    const parent = values.cwd === undefined ? findParentProject(cwd) : undefined;
    if (parent) {
      throw new UsageError(`上のフォルダに ${CONFIG_FILE} があります: ${parent}\nそちらで実行してください。ここに別の 1 組を作るなら --cwd . を付けます`);
    }
    return {
      cwd,
      project: {
        ...createProject(dir ?? DEFAULT_DIR, format ?? 'react-modules', preset ?? 'minimal', singlePreset),
        ...(storageKey !== undefined && { storageKey }),
        ...(useClient && { useClient }),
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
  return {
    cwd,
    project: {
      ...existing,
      preset: preset ?? existing.preset,
      singlePreset: singlePreset || existing.singlePreset === true,
      ...(storageKey !== undefined && { storageKey }),
      ...(useClient && { useClient }),
    },
    isNew: false,
    lost: false,
    presetChanged: preset !== undefined && preset !== existing.preset,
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
}

function report({ log, warn }: Output, cwd: string, project: Project, { created, updated, kept }: Result, { dryRun, force, files }: ReportOptions) {
  if (dryRun) {
    for (const name of created) log(`  追加 ${project.dir}/${name}`);
    for (const name of updated) log(`  更新 ${project.dir}/${name}`);
  }
  const how = force ? '名指しした部品のものではないため。すべて上書きするには letforge update --force' : '上書きするには --force';
  for (const name of kept) warn(`編集済みのため残しました: ${project.dir}/${name}（${how}）`);
  const missing = kept.includes('index.ts') ? brokenIndex(cwd, project, files.get('index.ts')!) : [];
  if (missing.length > 0) {
    warn(`\nindex.ts を編集しているため、次の行が入っていません。${importPath(project)} から読み込めない部品があります:`);
    for (const line of missing) warn(`  ${line}`);
    warn(`${project.dir}/index.ts を消して letforge update を実行すると直ります。自分の変更は、別のファイルに書いてください。\n`);
  }
  if (kept.length >= 5 && kept.length * 2 >= files.size) {
    warn(`\n多くのファイルが「編集済み」になっています。Prettier などの整形がかかった可能性があります。`);
    warn(`git diff で自分の変更がないことを確かめ、${project.dir}/ を整形の対象から外してから、letforge update --force を実行してください。\n`);
  }
  const summary = `追加 ${created.length}、更新 ${updated.length}${kept.length > 0 ? `、維持 ${kept.length}` : ''}`;
  log(dryRun ? `${summary}（--dry-run のため書き込んでいません）` : `${project.dir} に書き出しました（${summary}）`);
}

/** `--single-preset` で固定したときの注意と、使わなくなったファイルを知らせる。 */
function singlePresetGuide({ log }: Output, project: Project, { unused }: Result, presetChanged: boolean) {
  if (!project.singlePreset) return;
  log(`\n${project.preset} に固定しています（--single-preset）。実行時にほかのプリセットや効果音テーマへ切り替えないでください。音の再生で例外になります。data-theme でほかのテーマを指定しても、見た目は変わりません。`);
  if (presetChanged && project.format !== 'wc') {
    log(`LetforgeProvider の initial も { preset: '${project.preset}' } に変えてください。`);
  }
  if (unused.length > 0) {
    log(`今の構成では使わないファイルが残っています。自分のコードから読み込んでいなければ削除できます:`);
    for (const name of unused) log(`  ${project.dir}/${name}`);
  }
}

const importPath = (project: Project) => `./${project.dir.replace(/^src\//, '')}`;

function initGuide(project: Project): string {
  const path = importPath(project);
  if (project.format === 'wc') return `\nアプリの入口で読み込んでください:\n\n  import '${path}/theme/tokens.css';\n  import '${path}/theme/base.css'; // 素の HTML にも既定の文字を付ける（任意）\n  import '${path}';\n`;
  return `
アプリの入口（main.tsx など）で読み込み、全体を囲んでください:

  import '${path}/theme/tokens.css';
  import '${path}/theme/base.css'; // 素の HTML にも既定の文字を付ける（任意）
  import { LetforgeProvider } from '${path}';

  <LetforgeProvider initial={{ preset: '${project.preset}' }}${project.storageKey ? ` storageKey="${project.storageKey}"` : ''}>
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

const templateGuide = (project: Project, file: string) => `
ひな形は、通知を出せるように ToastProvider の中で使います:

  import { ToastProvider } from '${importPath(project)}';
  import { ${file} } from './${templatesDir(project.dir).replace(/^src\//, '')}/${file}';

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

function init(args: string[], output: Output): number {
  const { values, positionals } = parse(args, COMMON);
  if (positionals.length > 0) throw new UsageError(`init に部品は指定できません。add を使ってください: ${positionals.join(' ')}`);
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

/** 導入済みのファイルを、この CLI の版にそろえる。 */
function update(args: string[], output: Output): number {
  const { format: _format, dir: _dir, ...options } = COMMON;
  const { values, positionals } = parse(args, options);
  if (positionals.length > 0) throw new UsageError(`update は導入済みのすべてのファイルが対象です。部品は指定できません: ${positionals.join(' ')}`);
  const before = requireProject(openDirectory(values.cwd), values['allow-older']);
  const { cwd, project, presetChanged } = openProject(values);
  const files = plan(readSources(), project);
  const dryRun = values['dry-run'];
  const result = writeFiles(cwd, project, files, { force: values.force, dryRun });
  output.log(`${before.version ?? '0.18.0 以前'} → ${VERSION}`);
  report(output, cwd, project, result, { dryRun, force: values.force, files });
  singlePresetGuide(output, project, result, presetChanged);
  if (!dryRun && result.created.length + result.updated.length > 0) {
    output.log('git diff で変更を確かめ、型検査とビルドを実行してください。');
    guideNote(output, cwd);
    const note = formatterNote(cwd, project);
    if (note) output.log(`\n${note}`);
  }
  return result.kept.length > 0 ? 1 : 0;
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
  const { files: _files, check: _check, version, ...installed } = project;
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
  log(`最初のテーマ    ${project.preset}${project.singlePreset ? '（固定）' : ''}`);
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

function add(args: string[], output: Output): number {
  const { values, request, templates } = parseAdd(args);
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
    if (screens.length > 0) output.log(templateGuide(next, screens[0]!.file));
    else if (components.length > 0) {
      if (next.format === 'wc') {
        const first = components[0]!;
        const tag = componentName(first);
        const wcInfo = tag ? describe(sources).components.find((item) => item.name === tag)?.wc : undefined;
        if (wcInfo) {
          output.log(
            `TypeScript で型を使う場合は次のように読み込めます:\n\n  import type { ${wcInfo.className} } from '${importPath(next)}/web-components/${wcInfo.tag}';\n`,
          );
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
    for (const { name, label, sounds, icons, wc } of catalog.components) {
      log(`  ${pad(name, 18)}${label}`);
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

/** いつも最新版を指す URL。書き込んだ指示書や CI の設定が、版を上げても古くならない。 */
export const LATEST = 'https://nagatani.github.io/Letforge/letforge.tgz';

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

function runCheck(args: string[], output: Output): number {
  const { log } = output;
  const { values, positionals } = parse(args, {
    strict: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    cwd: { type: 'string' },
  });
  const cwd = openDirectory(values.cwd);
  const project = readProject(cwd);
  warnOlder(output, project);
  const result = checkProject(cwd, project, readSources().get('trellislet/src/theme/tokens.css')!, positionals);
  log(values.json ? JSON.stringify(result, null, 2) : formatFindings(result));
  // 何も調べていないのに、合格に見えないようにする
  if (result.checked === 0) return 2;
  return result.findings.some(({ level }) => values.strict || level === 'error') ? 1 : 0;
}

function guide(args: string[], output: Output): number {
  const { log } = output;
  const { values, positionals } = parse(args, { write: { type: 'string' }, cwd: { type: 'string' } });
  if (positionals.length > 0) throw new UsageError(`書き込み先は --write で指定してください。例: letforge guide --write ${positionals[0]}`);
  const cwd = openDirectory(values.cwd);
  const project = requireProject(cwd, true);
  warnOlder(output, project);
  const text = guideFor(project, `npx ${LATEST}`);
  if (values.write === undefined) {
    log(text);
    return 0;
  }
  const done = { created: '作成しました', updated: '更新しました', same: '変更はありません' }[writeGuide(cwd, values.write, text)];
  log(`${values.write}：${done}。部品を足したあとは、もう一度実行すると一覧が新しくなります。`);
  return 0;
}

/** CLI の本体。終了コードを返す。 */
export function run(argv: string[], output: Output): number {
  const [command, ...args] = argv;
  const commands: Record<string, (args: string[], output: Output) => number> = { init, add, update, remove, status, list, check: runCheck, guide };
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
