import { NumberInput as BaseNumberInput, type NumberInputProps as BaseNumberInputProps } from 'trellislet/react/NumberInput';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface NumberInputProps extends BaseNumberInputProps {
  /** 値が変わったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function NumberInput({ sound, onValueChange, ...rest }: NumberInputProps) {
  const { emit } = useSound();
  return (
    <BaseNumberInput
      {...rest}
      onValueChange={(value) => {
        emit('slide.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
