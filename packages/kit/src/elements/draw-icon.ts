/** Glyphlet との接点。アイコンの SVG を import するのは、このファイルだけにする。 */
import { outlineIcons, type IconName } from 'glyphlet/svg';
import { renderStyledIcon } from 'glyphlet/svg/sets';
import type { IconStyle } from '../core/presets';

/** 名前のアイコンを SVG 文字列にする。登録されていない名前なら `null`。 */
export function drawIcon(name: string, style: IconStyle & { title?: string | undefined }): string | null {
  return Object.hasOwn(outlineIcons, name) ? renderStyledIcon(name as IconName, style) : null;
}

/** あとからアイコンが使えるようになったときの知らせを受け取る。この実装では、はじめからすべて使える。 */
export const watchIcons = (_listener: () => void): (() => void) => () => {};
