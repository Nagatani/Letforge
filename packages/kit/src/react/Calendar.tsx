import { Calendar as BaseCalendar, type CalendarProps as BaseCalendarProps } from 'trellislet/react/Calendar';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface CalendarProps extends BaseCalendarProps {
  /** 日付を選んだときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Calendar({ sound, onValueChange, ...rest }: CalendarProps) {
  const { emit } = useSound();
  return (
    <BaseCalendar
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
