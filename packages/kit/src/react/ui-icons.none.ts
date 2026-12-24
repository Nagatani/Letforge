/** アイコンなしの実装。部品は Trellislet の標準のアイコンを使う。 */
import type { IconSet } from 'trellislet/react/IconSetProvider';
import type { IconVariant } from '../core/presets';

export const uiIcons: Partial<Record<IconVariant, IconSet>> = {};
