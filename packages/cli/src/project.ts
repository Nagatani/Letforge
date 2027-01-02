/** コピー先のプロジェクト。letforge.json の読み書きと、編集済みファイルを守った書き出し。 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { FRAMEWORKS } from './editor.ts';
import { decodeBrand } from './brand.ts';
import { PRESET_NAMES, type PresetName } from '../../kit/src/core/presets.ts';
import { isRuleId, type RuleId } from '../../trellislet/src/guidelines/rules.ts';
import { componentName, FORMATS, type Format } from './names.ts';
import type { Install } from './plan.ts';
import { isNewer, isVersion, VERSION } from './version.ts';

export const CONFIG_FILE = 'letforge.json';
export const DEFAULT_DIR = 'src/letforge';

/** 利用者に見せるエラー。スタックトレースは出さない。 */
export class UsageError extends Error {}

/** `letforge check` の設定。利用者が letforge.json に書く。 */
export interface CheckConfig {
  /** 調べないファイルやフォルダ。 */
  ignore?: string[];
  /** 調べない規則と、その理由。 */
  off?: Partial<Record<RuleId, string>>;
  /** 使う明るさ。片方しか使わないときに指定する。 */
  modes?: Array<'light' | 'dark'>;
  /** 使う言葉 → 使わない言葉。 */
  terms?: Record<string, string[]>;
}

export interface Skipped {
  /** 取り込まなかった内容のハッシュ。同じ内容を何度も知らせないために使う。 */
  next: string;
  /** いまのファイルの元になった版。あとから合わせるときに、元の内容を取り出す。 */
  base?: string;
}

export interface Project extends Install {
  /** 最後に書き出した CLI の版。0.18.0 までに作った設定にはない。 */
  version?: string;
  /** 書き出し先。プロジェクトのルートからの相対パス。 */
  dir: string;
  /** 書き出したファイルのハッシュ。利用者が編集したかどうかを見分ける。 */
  files: Record<string, string>;
  /** 編集済みのため、新しい内容を取り込まなかったファイル。 */
  skipped?: Record<string, Skipped>;
  check?: CheckConfig;
}

export const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export function createProject(dir: string, format: Format, preset: PresetName, singlePreset = false): Project {
  return { version: VERSION, dir, format, preset, components: {}, sound: false, icons: [], animations: [], motion: false, inspector: false, iconSets: false, singlePreset, files: {} };
}

/** localStorage の名前。生成するコードに埋め込むので、使える文字を絞る。 */
export const isStorageKey = (value: unknown): value is string => typeof value === 'string' && /^[\w.:-]+$/.test(value);

/** 古い版が動いているときの直し方。 */
export const HOW_TO_RENEW = 'npx は一度取得した版を使い続けます。版の付いた最新の URL で実行してください（https://nagatani.github.io/Letforge/#/builder）';

/** 書き出し先がプロジェクトの中にあることを確かめ、区切りを揃えて返す。 */
export function checkDir(cwd: string, dir: string, option = '--dir'): string {
  const path = relative(cwd, join(cwd, dir)).replaceAll('\\', '/');
  if (isAbsolute(dir) || path === '' || path === '..' || path.startsWith('../')) {
    throw new UsageError(`${option} には、プロジェクトの中の${option === '--dir' ? 'フォルダ' : 'ファイル'}を相対パスで指定してください: ${dir}`);
  }
  return path;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');

export function readCheck(value: unknown, broken: (reason: string) => UsageError): CheckConfig {
  if (!isObject(value)) throw broken('check がオブジェクトではありません');
  const { ignore, off, modes, terms } = value;
  if (ignore !== undefined && !isStrings(ignore)) throw broken('check.ignore は、パスの配列で書いてください');
  if (modes !== undefined && !(isStrings(modes) && modes.length > 0 && modes.every((mode) => mode === 'light' || mode === 'dark'))) {
    throw broken('check.modes は、"light" と "dark" の配列で書いてください');
  }
  if (off !== undefined) {
    if (!isObject(off)) throw broken('check.off は、{ "規則": "理由" } の形で書いてください');
    for (const [rule, reason] of Object.entries(off)) {
      if (!isRuleId(rule)) throw broken(`check.off の「${rule}」という規則はありません（一覧: letforge list rules）`);
      if (typeof reason !== 'string' || !reason.trim()) throw broken(`check.off の ${rule} に、外す理由を書いてください`);
    }
  }
  if (terms !== undefined) {
    if (!isObject(terms) || !Object.values(terms).every((words) => isStrings(words) && words.every(Boolean))) {
      throw broken('check.terms は、{ "使う言葉": ["使わない言葉"] } の形で書いてください');
    }
    for (const [use, words] of Object.entries(terms)) {
      if ((words as string[]).includes(use)) throw broken(`check.terms の「${use}」が、使う言葉と使わない言葉の両方にあります`);
    }
  }
  return {
    ...(ignore !== undefined && { ignore: ignore.map((path) => path.replace(/^\.\//, '').replace(/\/+$/, '')) }),
    ...(off !== undefined && { off: off as CheckConfig['off'] }),
    ...(modes !== undefined && { modes: modes as CheckConfig['modes'] }),
    ...(terms !== undefined && { terms: terms as CheckConfig['terms'] }),
  } as CheckConfig;
}

export function readProject(cwd: string): Project | null {
  const path = join(cwd, CONFIG_FILE);
  if (!existsSync(path)) return null;
  const broken = (reason: string) => new UsageError(`${CONFIG_FILE} を読み込めません: ${reason}`);
  let data: unknown;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw broken('JSON の形式が正しくありません');
  }
  if (!isObject(data)) throw broken('オブジェクトではありません');
  const { dir, format, preset, theme, components, sound, icons, animations = [], motion, inspector, iconSets, singlePreset, storageKey, useClient, frameworks, version, files, skipped, check } = data;
  if (version !== undefined && !isVersion(version)) throw broken('version が正しくありません');
  if (storageKey !== undefined && !isStorageKey(storageKey)) throw broken('storageKey が正しくありません');
  if (typeof dir !== 'string') throw broken('dir がありません');
  if (!FORMATS.includes(format as Format)) throw broken('format が正しくありません');
  if (!PRESET_NAMES.includes(preset as PresetName)) throw broken('preset が正しくありません');
  if (theme !== undefined) {
    const brand = typeof theme === 'string' ? decodeBrand(theme) : '文字で書いてください';
    if (typeof brand === 'string') throw broken(`theme を読めません。${brand}`);
    if (brand.base !== preset) throw broken(`theme の元（${brand.base}）と preset（${preset}）が違います`);
  }
  if (!isObject(components) || Object.keys(components).some((name) => componentName(name) !== name)) {
    throw broken(`components に未知の部品があります${version && isNewer(version) ? `。新しい版（${version}）で作られています。${HOW_TO_RENEW}` : ''}`);
  }
  if (!Array.isArray(icons) || !icons.every((name) => typeof name === 'string')) throw broken('icons が正しくありません');
  if (!Array.isArray(animations) || !animations.every((name) => typeof name === 'string')) throw broken('animations が正しくありません');
  return {
    ...(version !== undefined && { version }),
    dir: checkDir(cwd, dir),
    format: format as Format,
    preset: preset as PresetName,
    ...(theme !== undefined && { theme: theme as string }),
    components: Object.fromEntries(
      Object.entries(components).map(([name, value]) => [name, { wired: isObject(value) && value.wired === true }]),
    ),
    sound: sound === true,
    icons,
    // 0.13.0 までに作った設定には animations と motion がない
    animations,
    motion: motion === true,
    inspector: inspector === true,
    // 0.1.0 で作った設定には iconSets がない
    iconSets: iconSets === undefined ? icons.length > 0 : iconSets === true,
    singlePreset: singlePreset === true,
    ...(storageKey !== undefined && { storageKey }),
    ...(typeof useClient === 'boolean' && { useClient }),
    ...(isStrings(frameworks) && { frameworks: FRAMEWORKS.filter((name) => frameworks.includes(name)) }),
    files: isObject(files) ? (files as Record<string, string>) : {},
    ...(isObject(skipped) && {
      skipped: Object.fromEntries(
        Object.entries(skipped).flatMap(([name, value]) => {
          // 0.22.2 は、ハッシュだけを書いていた
          const { next, base } = isObject(value) ? value : { next: value, base: undefined };
          return typeof next === 'string' ? [[name, { next, ...(isVersion(base) && { base }) }]] : [];
        }),
      ),
    }),
    ...(check !== undefined && { check: readCheck(check, broken) }),
  };
}

export interface Result {
  created: string[];
  updated: string[];
  /** 利用者が編集していたため、書き換えなかったファイル。 */
  kept: string[];
  /** `kept` のうち、新しい版で中身が変わっているもの。 */
  behind: string[];
  /** 利用者の変更を残したまま、新しい版を取り込んだファイル。 */
  merged: string[];
  /** `merged` のうち、同じ場所を両方で変えていて、印を付けたもの。 */
  conflicts: string[];
  /** 前に更新したときから、利用者に届く内容が変わったか。 */
  changed: boolean;
  /** 以前に書き出したが、今の構成では使わないファイル。消さずに知らせる。 */
  unused: string[];
}

export interface FileState {
  /** 書き出したあとに、利用者が変えたもの。 */
  edited: string[];
  /** 記録にあるのに、見つからないもの。 */
  missing: string[];
}

/** 書き出したファイルが、いまどうなっているか。 */
export function inspectFiles(cwd: string, project: Project): FileState {
  const state: FileState = { edited: [], missing: [] };
  for (const [name, recorded] of Object.entries(project.files)) {
    const path = join(cwd, project.dir, name);
    if (!existsSync(path)) state.missing.push(name);
    else if (hash(readFileSync(path, 'utf8').replaceAll('\r\n', '\n')) !== recorded) state.edited.push(name);
  }
  return state;
}

/** 書き出したファイルを消す。利用者が編集したものは残す。消したものの記録は `project.files` から除いて返す。 */
export function deleteFiles(cwd: string, project: Project, names: readonly string[], { dryRun = false } = {}) {
  const edited = new Set(inspectFiles(cwd, project).edited);
  const deleted = names.filter((name) => Object.hasOwn(project.files, name) && !edited.has(name) && existsSync(join(cwd, project.dir, name)));
  const kept = names.filter((name) => edited.has(name));
  if (!dryRun) {
    for (const name of deleted) {
      rmSync(join(cwd, project.dir, name));
      // 空になったフォルダも、書き出し先の中だけ片付ける
      for (let dir = dirname(name); dir !== '.' && readdirSync(join(cwd, project.dir, dir)).length === 0; dir = dirname(dir)) {
        rmdirSync(join(cwd, project.dir, dir));
      }
    }
  }
  const gone = new Set(names.filter((name) => !edited.has(name)));
  return { deleted, kept, project: { ...project, files: Object.fromEntries(Object.entries(project.files).filter(([name]) => !gone.has(name))) } };
}

/** ファイルを書き出す。利用者が編集したものは、`force` がなければ残す。 */
export function writeFiles(
  cwd: string,
  project: Project,
  files: ReadonlyMap<string, string>,
  {
    force = false,
    dryRun = false,
    merge,
  }: {
    force?: boolean | ((name: string) => boolean);
    dryRun?: boolean;
    /** 編集したファイルに新しい内容を合わせる。合わせられなければ `undefined` を返し、ファイルはそのまま残る。 */
    merge?: (name: string, mine: string, next: string) => { text: string; conflict: boolean } | undefined;
  } = {},
): Result {
  const forced = typeof force === 'function' ? force : () => force;
  const unused = Object.keys(project.files).filter((name) => !files.has(name) && existsSync(join(cwd, project.dir, name)));
  const result: Result = { created: [], updated: [], kept: [], behind: [], merged: [], conflicts: [], changed: false, unused };
  const hashes = { ...project.files };
  const skipped: Record<string, Skipped> = {};
  for (const [name, code] of files) {
    const path = join(cwd, project.dir, name);
    const current = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
    // Git の autocrlf で改行だけが変わったものは、編集とみなさない
    const normalized = current?.replaceAll('\r\n', '\n');
    if (normalized === code) {
      hashes[name] = hash(code);
      continue;
    }
    if (normalized !== undefined && hash(normalized) !== project.files[name] && !forced(name)) {
      const next = hash(code);
      const merged = next === project.files[name] ? undefined : merge?.(name, normalized, code);
      if (merged) {
        result.merged.push(name);
        if (merged.conflict) result.conflicts.push(name);
        result.changed = true;
        hashes[name] = next;
        if (!dryRun) writeFileSync(path, current!.includes('\r\n') ? merged.text.replaceAll('\n', '\r\n') : merged.text);
        continue;
      }
      result.kept.push(name);
      if (next !== project.files[name]) {
        result.behind.push(name);
        const before = project.skipped?.[name];
        const base = before ? before.base : project.version;
        skipped[name] = { next, ...(base && { base }) };
        if (next !== before?.next) result.changed = true;
      }
      continue;
    }
    result[current === undefined ? 'created' : 'updated'].push(name);
    result.changed = true;
    hashes[name] = hash(code);
    if (dryRun) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, code);
  }
  if (!dryRun) {
    const sorted = Object.fromEntries(Object.entries(hashes).sort(([a], [b]) => (a < b ? -1 : 1)));
    const { skipped: _, ...rest } = project;
    writeFileSync(join(cwd, CONFIG_FILE), `${JSON.stringify({ ...rest, version: VERSION, files: sorted, ...(Object.keys(skipped).length > 0 && { skipped }) }, null, 2)}\n`);
  }
  return result;
}
