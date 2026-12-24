import { Popover as BasePopover, type PopoverProps as BasePopoverProps } from 'trellislet/react/Popover';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface PopoverProps extends BasePopoverProps {
  /** 開閉したときの音。省略時は開くときと閉じるときで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Popover({ sound, onOpenChange, ...rest }: PopoverProps) {
  const { emit } = useSound();
  return (
    <BasePopover
      {...rest}
      onOpenChange={(open) => {
        emit(open ? 'disclosure.open' : 'disclosure.close', sound);
        onOpenChange?.(open);
      }}
    />
  );
}
