import { Menu as BaseMenu, type MenuProps as BaseMenuProps } from 'trellislet/react/Menu';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { MenuItem } from 'trellislet/react/Menu';

export interface MenuProps extends BaseMenuProps {
  /** 開閉したときと選んだときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Menu({ sound, onOpenChange, onSelect, ...rest }: MenuProps) {
  const { emit } = useSound();
  return (
    <BaseMenu
      {...rest}
      onOpenChange={(open) => {
        emit(open ? 'disclosure.open' : 'disclosure.close', sound);
        onOpenChange?.(open);
      }}
      onSelect={(id) => {
        emit('menu.select', sound);
        onSelect?.(id);
      }}
    />
  );
}
