import { DatePicker as BaseDatePicker, type DatePickerProps as BaseDatePickerProps } from 'trellislet/react/DatePicker';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface DatePickerProps extends BaseDatePickerProps {
  /** 日付が決まったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function DatePicker({ sound, onValueChange, ...rest }: DatePickerProps) {
  const { emit } = useSound();
  return (
    <BaseDatePicker
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
