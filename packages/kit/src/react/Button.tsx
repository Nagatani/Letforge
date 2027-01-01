import { Button as BaseButton, type ButtonProps as BaseButtonProps } from 'trellislet/react/Button';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface ButtonProps extends BaseButtonProps {
  /** 押したときの音。省略時は variant に応じた音（`pressed` があれば切り替えの音）、`false` で無音。 */
  sound?: SoundSetting;
}

export function Button({ sound, pressed, variant = pressed === undefined ? 'primary' : 'outline', onClick, ...rest }: ButtonProps) {
  const { emit } = useSound();
  return (
    <BaseButton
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
