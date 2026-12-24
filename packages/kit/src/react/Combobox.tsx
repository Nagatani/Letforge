import { Combobox as BaseCombobox, type ComboboxProps as BaseComboboxProps } from 'trellislet/react/Combobox';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { ComboboxOption } from 'trellislet/react/Combobox';

export interface ComboboxProps extends BaseComboboxProps {
  /** 選んだときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Combobox({ sound, onValueChange, ...rest }: ComboboxProps) {
  const { emit } = useSound();
  return (
    <BaseCombobox
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
