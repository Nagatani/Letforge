import type { IconComponent } from '@letforge/kit/react';
import * as glyphs from 'glyphlet/react/switchable';

/** `check-circle` のような名前からアイコンを引く。名前で扱うのは目録を表示する画面だけ。 */
export function glyph(name: string): IconComponent {
  const key = `${name.replace(/(?:^|-)(\w)/g, (_, char: string) => char.toUpperCase())}Icon`;
  return (glyphs as unknown as Record<string, IconComponent>)[key] ?? glyphs.HelpCircleIcon;
}
