import { PinInput as BasePinInput, type PinInputProps as BasePinInputProps } from 'trellislet/react/PinInput';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface PinInputProps extends BasePinInputProps {
  /** 桁を入れたときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function PinInput({ sound, onValueChange, ...rest }: PinInputProps) {
  const { emit } = useSound();
  return (
    <BasePinInput
      {...rest}
      onValueChange={(value) => {
        emit('slide.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
