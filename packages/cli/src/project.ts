/** コピー先のプロジェクト。letforge.json の読み書きと、編集済みファイルを守った書き出し。 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { PRESET_NAMES, type PresetName } from '../../kit/src/core/presets.ts';
import { isRuleId, type RuleId } from '../../trellislet/src/guidelines/rules.ts';
import { componentName, FORMATS, type Format } from './names.ts';
import type { Install } from './plan.ts';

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
}

export interface Project extends Install {
  /** 書き出し先。プロジェクトのルートからの相対パス。 */
  dir: string;
  /** 書き出したファイルのハッシュ。利用者が編集したかどうかを見分ける。 */
  files: Record<string, string>;
  check?: CheckConfig;
}

const hash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);

export function createProject(dir: string, format: Format, preset: PresetName, singlePreset = false): Project {
  return { dir, format, preset, components: {}, sound: false, icons: [], animations: [], motion: false, inspector: false, iconSets: false, singlePreset, files: {} };
}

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

function readCheck(value: unknown, broken: (reason: string) => UsageError): CheckConfig {
  if (!isObject(value)) throw broken('check がオブジェクトではありません');
  const { ignore, off, modes } = value;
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
  return {
    ...(ignore !== undefined && { ignore: ignore.map((path) => path.replace(/^\.\//, '').replace(/\/+$/, '')) }),
    ...(off !== undefined && { off: off as CheckConfig['off'] }),
    ...(modes !== undefined && { modes: modes as CheckConfig['modes'] }),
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
  const { dir, format, preset, components, sound, icons, animations = [], motion, inspector, iconSets, singlePreset, files, check } = data;
  if (typeof dir !== 'string') throw broken('dir がありません');
  if (!FORMATS.includes(format as Format)) throw broken('format が正しくありません');
  if (!PRESET_NAMES.includes(preset as PresetName)) throw broken('preset が正しくありません');
  if (!isObject(components) || Object.keys(components).some((name) => componentName(name) !== name)) {
    throw broken('components に未知の部品があります');
  }
  if (!Array.isArray(icons) || !icons.every((name) => typeof name === 'string')) throw broken('icons が正しくありません');
  if (!Array.isArray(animations) || !animations.every((name) => typeof name === 'string')) throw broken('animations が正しくありません');
  return {
    dir: checkDir(cwd, dir),
    format: format as Format,
    preset: preset as PresetName,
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
    files: isObject(files) ? (files as Record<string, string>) : {},
    ...(check !== undefined && { check: readCheck(check, broken) }),
  };
}

export interface Result {
  created: string[];
  updated: string[];
  /** 利用者が編集していたため、書き換えなかったファイル。 */
  kept: string[];
  /** 以前に書き出したが、今の構成では使わないファイル。消さずに知らせる。 */
  unused: string[];
}

/** ファイルを書き出す。利用者が編集したものは、`force` がなければ残す。 */
export function writeFiles(
  cwd: string,
  project: Project,
  files: ReadonlyMap<string, string>,
  { force = false, dryRun = false } = {},
): Result {
  const unused = Object.keys(project.files).filter((name) => !files.has(name) && existsSync(join(cwd, project.dir, name)));
  const result: Result = { created: [], updated: [], kept: [], unused };
  const hashes = { ...project.files };
  for (const [name, code] of files) {
    const path = join(cwd, project.dir, name);
    const current = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
    // Git の autocrlf で改行だけが変わったものは、編集とみなさない
    const normalized = current?.replaceAll('\r\n', '\n');
    if (normalized === code) {
      hashes[name] = hash(code);
      continue;
    }
    if (normalized !== undefined && hash(normalized) !== project.files[name] && !force) {
      result.kept.push(name);
      continue;
    }
    result[current === undefined ? 'created' : 'updated'].push(name);
    hashes[name] = hash(code);
    if (dryRun) continue;
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, code);
  }
  if (!dryRun) {
    const sorted = Object.fromEntries(Object.entries(hashes).sort(([a], [b]) => (a < b ? -1 : 1)));
    writeFileSync(join(cwd, CONFIG_FILE), `${JSON.stringify({ ...project, files: sorted }, null, 2)}\n`);
  }
  return result;
}
