import { Drawer as BaseDrawer, type DrawerProps as BaseDrawerProps } from 'trellislet/react/Drawer';
import type { SoundSetting } from '../core/events';
import { useOpenSound } from './useOpenSound';

export interface DrawerProps extends BaseDrawerProps {
  /** 開閉したときの音。省略時は開くときと閉じるときで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Drawer({ sound, ...rest }: DrawerProps) {
  useOpenSound(rest.open, 'drawer.open', 'drawer.close', sound);
  return <BaseDrawer {...rest} />;
}
