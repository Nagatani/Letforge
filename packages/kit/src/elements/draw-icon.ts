/** Glyphlet との接点。アイコンの SVG を import するのは、このファイルだけにする。 */
import { outlineIcons, renderIcon, type IconName } from 'glyphlet/svg';
import type { IconStyle } from '../core/presets';

/** 名前のアイコンを SVG 文字列にする。登録されていない名前なら `null`。 */
export function drawIcon(name: string, style: IconStyle & { title?: string }): string | null {
  return Object.hasOwn(outlineIcons, name) ? renderIcon(name as IconName, style) : null;
}
