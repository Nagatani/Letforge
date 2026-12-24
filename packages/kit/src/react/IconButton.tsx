import { IconButton as BaseIconButton, type IconButtonProps as BaseIconButtonProps } from 'trellislet/react/IconButton';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface IconButtonProps extends BaseIconButtonProps {
  /** 押したときの音。省略時は variant に応じた音、`false` で無音。 */
  sound?: SoundSetting;
}

export function IconButton({ sound, variant = 'ghost', onClick, ...rest }: IconButtonProps) {
  const { emit } = useSound();
  return (
    <BaseIconButton
      {...rest}
      variant={variant}
      onClick={(event) => {
        emit(`press.${variant}`, sound);
        onClick?.(event);
      }}
    />
  );
}
