/** Trellislet の部品が内側で使うアイコン（×、矢印、チェックなど）。描き方ごとのセット。 */
import { cyberpunkIcons } from 'trellislet/react/icon-sets/cyberpunk';
import { modernIcons } from 'trellislet/react/icon-sets/modern';
import { organicIcons } from 'trellislet/react/icon-sets/organic';
import { retroIcons } from 'trellislet/react/icon-sets/retro';
import { showaIcons } from 'trellislet/react/icon-sets/showa';
import { waIcons } from 'trellislet/react/icon-sets/wa';
import type { IconSet } from 'trellislet/react/IconSetProvider';
import type { IconVariant } from '../core/presets';

export const uiIcons: Partial<Record<IconVariant, IconSet>> = {
  modern: modernIcons,
  organic: organicIcons,
  retro: retroIcons,
  cyberpunk: cyberpunkIcons,
  wa: waIcons,
  showa: showaIcons,
};
