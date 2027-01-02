/** 変更履歴（CHANGELOG.md）から、更新で変わる分だけを取り出す。 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isNewer } from './version.ts';

// 配布版では package/CHANGELOG.md、リポジトリの中では一番上にある
const path = join(import.meta.dirname, '../../..', 'CHANGELOG.md');

export interface Change {
  version: string;
  /** 見出しを除いた本文。 */
  text: string;
}

/** `from` より新しく、`to` までの変更を、新しい順に返す。`from` が分からなければ、載っているものすべて。 */
export function changesBetween(from: string | undefined, to: string, changelog = existsSync(path) ? readFileSync(path, 'utf8') : ''): Change[] {
  return changelog
    .replaceAll('\r\n', '\n')
    .split(/^## /m)
    .slice(1)
    .flatMap((section) => {
      const version = section.match(/^\d+\.\d+\.\d+/)?.[0];
      if (!version || isNewer(version, to) || (from && !isNewer(version, from))) return [];
      // 版の一覧のあとに続く、地の文は含めない
      return [{ version, text: section.slice(section.indexOf('\n')).split(/^これより前の変更は/m)[0]!.trim() }];
    });
}
