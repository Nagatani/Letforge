import { TimeInput as BaseTimeInput, type TimeInputProps as BaseTimeInputProps } from 'trellislet/react/TimeInput';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface TimeInputProps extends BaseTimeInputProps {
  /** 時刻が変わったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function TimeInput({ sound, onValueChange, ...rest }: TimeInputProps) {
  const { emit } = useSound();
  return (
    <BaseTimeInput
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
