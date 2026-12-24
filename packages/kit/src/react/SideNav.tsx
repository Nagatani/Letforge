import { SideNav as BaseSideNav, type SideNavProps as BaseSideNavProps } from 'trellislet/react/SideNav';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { SideNavGroup, SideNavItem } from 'trellislet/react/SideNav';

export interface SideNavProps extends BaseSideNavProps {
  /** 画面を移ったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function SideNav({ sound, onValueChange, ...rest }: SideNavProps) {
  const { emit } = useSound();
  return (
    <BaseSideNav
      {...rest}
      onValueChange={(value) => {
        emit('tab.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
