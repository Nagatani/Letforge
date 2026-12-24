import type { ReactNode } from 'react';
import type { IconRole } from '../core/icons';
import { Icon } from './Icon';
import { iconSet } from './icon-set';

/** 役割に合うアイコン。登録がなければ `undefined` を返し、Trellislet の既定のアイコンに任せる。 */
export function roleIcon(role: IconRole | undefined, size = '1em'): ReactNode {
  const glyph = role && iconSet[role];
  return glyph ? <Icon of={glyph} size={size} /> : undefined;
}
