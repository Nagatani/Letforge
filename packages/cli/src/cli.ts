import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import { animationCatalog, iconCatalog } from '../../glyphlet/src/assets/catalog.ts';
import { TEMPLATES } from '../../trellislet/src/templates/catalog.ts';
import { PRESET_NAMES, type PresetName } from '../../kit/src/core/presets.ts';
import { checkProject, formatFindings, guideFor, LEVELS, writeGuide } from './check.ts';
import { COMPONENT_NAMES, componentName, FORMATS, pascal, type Format } from './names.ts';
import { merge, plan, type AddRequest } from './plan.ts';
import {
  checkDir,
  CONFIG_FILE,
  createProject,
  DEFAULT_DIR,
  readProject,
  UsageError,
  writeFiles,
  type Project,
  type Result,
} from './project.ts';
import { describe, readSources } from './registry.ts';
import { templateComponents, templatesDir, writeTemplates } from './templates.ts';

const HELP = `letforge — UI・アイコン・効果音を、必要な分だけプロジェクトへコピーする

使い方
  letforge init                    共通のファイル（theme/、テーマの切り替え）を置く
  letforge add <部品...>           部品をコピーする。例: letforge add button modal --with-sound
  letforge list [種類]             一覧を表示する。種類: components / icons / sounds / animations / motions / templates / rules
  letforge check [パス...]         自分の画面が、デザインの規則に沿っているか調べる
  letforge guide                   規則と部品の使い分けを、AI や人に渡す指示書として出力する

init と add
  --format <形式>    ${FORMATS.join(' | ')}（既定は react-modules）
  --dir <フォルダ>   書き出し先（既定は ${DEFAULT_DIR}）
  --preset <名前>    ${PRESET_NAMES.join(' | ')}（既定は minimal）
  --single-preset    指定プリセットのアイコンセット・効果音テーマだけを含める
  --force            編集済みのファイルも上書きする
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

list
  --wc               Web Components 版の props・イベント・スロット・CSS 変数も表示する
  --json             JSON で出力する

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
    if (unknown.length > 0) throw new UsageError(`${label}が見つかりません: ${unknown.join(', ')}\n一覧: letforge list ${kind}`);
  }
}

const split = (value = '') => value.split(',').map((name) => name.trim()).filter(Boolean);

interface CommonValues {
  format?: string;
  dir?: string;
  preset?: string;
  'single-preset'?: boolean;
  cwd?: string;
}

/** 既存の設定を読むか、なければ指定に沿って新しく用意する。 */
function openProject(values: CommonValues): { cwd: string; project: Project; isNew: boolean; presetChanged: boolean } {
  const cwd = openDirectory(values.cwd);
  const format = oneOf<Format>('--format', values.format, FORMATS);
  const preset = oneOf<PresetName>('--preset', values.preset, PRESET_NAMES);
  const dir = values.dir === undefined ? undefined : checkDir(cwd, values.dir);
  const singlePreset = values['single-preset'] === true;
  const existing = readProject(cwd);
  if (!existing) {
    return {
      cwd,
      project: createProject(dir ?? DEFAULT_DIR, format ?? 'react-modules', preset ?? 'minimal', singlePreset),
      isNew: true,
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
    },
    isNew: false,
    presetChanged: preset !== undefined && preset !== existing.preset,
  };
}

export interface Output {
  log(text: string): void;
  warn(text: string): void;
}

function report({ log, warn }: Output, project: Project, { created, updated, kept }: Result, dryRun: boolean) {
  if (dryRun) {
    for (const name of created) log(`  追加 ${project.dir}/${name}`);
    for (const name of updated) log(`  更新 ${project.dir}/${name}`);
  }
  for (const name of kept) warn(`編集済みのため残しました: ${project.dir}/${name}（上書きするには --force）`);
  const summary = `追加 ${created.length}、更新 ${updated.length}${kept.length > 0 ? `、維持 ${kept.length}` : ''}`;
  log(dryRun ? `${summary}（--dry-run のため書き込んでいません）` : `${project.dir} に書き出しました（${summary}）`);
}

/** `--single-preset` で固定したときの注意と、使わなくなったファイルを知らせる。 */
function singlePresetGuide({ log }: Output, project: Project, { unused }: Result, presetChanged: boolean) {
  if (!project.singlePreset) return;
  log(`\n${project.preset} に固定しています（--single-preset）。実行時にほかのプリセットや効果音テーマへ切り替えないでください。音の再生で例外になります。`);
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

  <LetforgeProvider initial={{ preset: '${project.preset}' }}>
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

function init(args: string[], output: Output): number {
  const { values, positionals } = parse(args, COMMON);
  if (positionals.length > 0) throw new UsageError(`init に部品は指定できません。add を使ってください: ${positionals.join(' ')}`);
  const { cwd, project, presetChanged } = openProject(values);
  const result = writeFiles(cwd, project, plan(readSources(), project), { force: values.force, dryRun: values['dry-run'] });
  report(output, project, result, values['dry-run']);
  singlePresetGuide(output, project, result, presetChanged);
  if (!values['dry-run']) output.log(`${initGuide(project)}\n画面を書いたら letforge check で、規則に沿っているか確かめられます。`);
  return result.kept.length > 0 ? 1 : 0;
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
    throw new UsageError(`部品が見つかりません: ${unknown.join(', ')}\n使える名前: ${COMPONENT_NAMES.join(', ')}`);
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
  const { cwd, project, isNew, presetChanged } = openProject(values);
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
  const result = writeFiles(cwd, next, plan(sources, next), { force: values.force, dryRun });
  report(output, next, result, dryRun);
  const placed = writeTemplates(cwd, next.dir, templates, sources, { force: values.force, dryRun });
  for (const path of placed.created) output.log(`  ひな形 ${path}`);
  for (const path of placed.updated) output.log(`  ひな形を上書き ${path}`);
  for (const path of placed.kept) output.warn(`既にあるため残しました: ${path}（上書きするには --force）`);
  singlePresetGuide(output, next, result, presetChanged);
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

function runCheck(args: string[], { log }: Output): number {
  const { values, positionals } = parse(args, {
    strict: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
    cwd: { type: 'string' },
  });
  const cwd = openDirectory(values.cwd);
  const result = checkProject(cwd, readProject(cwd), readSources().get('trellislet/src/theme/tokens.css')!, positionals);
  log(values.json ? JSON.stringify(result, null, 2) : formatFindings(result));
  return result.findings.some(({ level }) => values.strict || level === 'error') ? 1 : 0;
}

function guide(args: string[], { log }: Output): number {
  const { values, positionals } = parse(args, { write: { type: 'string' }, cwd: { type: 'string' } });
  if (positionals.length > 0) throw new UsageError(`書き込み先は --write で指定してください。例: letforge guide --write ${positionals[0]}`);
  const cwd = openDirectory(values.cwd);
  const project = readProject(cwd);
  if (!project) throw new UsageError(`${CONFIG_FILE} がありません。先に letforge init か add を実行してください`);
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
  const commands: Record<string, (args: string[], output: Output) => number> = { init, add, list, check: runCheck, guide };
  try {
    if (!command || command === 'help' || argv.includes('--help') || argv.includes('-h')) {
      output.log(HELP);
      return 0;
    }
    if (!Object.hasOwn(commands, command)) {
      throw new UsageError(`コマンドが見つかりません: ${command}\n使えるコマンド: ${Object.keys(commands).join(', ')}`);
    }
    return commands[command]!(args, output);
  } catch (error) {
    if (!(error instanceof UsageError)) throw error;
    output.warn(error.message);
    return 2;
  }
}
