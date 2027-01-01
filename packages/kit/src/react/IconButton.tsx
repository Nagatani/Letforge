import { IconButton as BaseIconButton, type IconButtonProps as BaseIconButtonProps } from 'trellislet/react/IconButton';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface IconButtonProps extends BaseIconButtonProps {
  /** 押したときの音。省略時は variant に応じた音（`pressed` があれば切り替えの音）、`false` で無音。 */
  sound?: SoundSetting;
}

export function IconButton({ sound, pressed, variant = 'ghost', onClick, ...rest }: IconButtonProps) {
  const { emit } = useSound();
  return (
    <BaseIconButton
      {...rest}
      pressed={pressed}
      variant={variant}
      onClick={(event) => {
        emit(pressed === undefined ? `press.${variant}` : pressed ? 'toggle.off' : 'toggle.on', sound);
        onClick?.(event);
      }}
    />
  );
}
