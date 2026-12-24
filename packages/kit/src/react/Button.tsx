import { Button as BaseButton, type ButtonProps as BaseButtonProps } from 'trellislet/react/Button';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface ButtonProps extends BaseButtonProps {
  /** 押したときの音。省略時は variant に応じた音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Button({ sound, variant = 'primary', onClick, ...rest }: ButtonProps) {
  const { emit } = useSound();
  return (
    <BaseButton
      {...rest}
      variant={variant}
      onClick={(event) => {
        emit(`press.${variant}`, sound);
        onClick?.(event);
      }}
    />
  );
}
