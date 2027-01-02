import { DateRangePicker as BaseDateRangePicker, type DateRangePickerProps as BaseDateRangePickerProps } from 'trellislet/react/DateRangePicker';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface DateRangePickerProps extends BaseDateRangePickerProps {
  /** 期間が変わったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function DateRangePicker({ sound, onValueChange, ...rest }: DateRangePickerProps) {
  const { emit } = useSound();
  return (
    <BaseDateRangePicker
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
