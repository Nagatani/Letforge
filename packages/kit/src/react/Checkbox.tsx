import { Checkbox as BaseCheckbox, type CheckboxProps as BaseCheckboxProps } from 'trellislet/react/Checkbox';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface CheckboxProps extends BaseCheckboxProps {
  /** 切り替えたときの音。省略時はオンとオフで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Checkbox({ sound, onCheckedChange, ...rest }: CheckboxProps) {
  const { emit } = useSound();
  return (
    <BaseCheckbox
      {...rest}
      onCheckedChange={(checked) => {
        emit(checked ? 'check.on' : 'check.off', sound);
        onCheckedChange?.(checked);
      }}
    />
  );
}
