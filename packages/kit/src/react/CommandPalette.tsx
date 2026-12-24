import {
  CommandPalette as BaseCommandPalette,
  type CommandPaletteProps as BaseCommandPaletteProps,
} from 'trellislet/react/CommandPalette';
import type { SoundSetting } from '../core/events';
import { useOpenSound } from './useOpenSound';

export type { CommandItem } from 'trellislet/react/CommandPalette';

export interface CommandPaletteProps extends BaseCommandPaletteProps {
  /** 開閉したときの音。省略時は開くときと閉じるときで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function CommandPalette({ sound, ...rest }: CommandPaletteProps) {
  useOpenSound(rest.open, 'modal.open', 'modal.close', sound);
  return <BaseCommandPalette {...rest} />;
}
