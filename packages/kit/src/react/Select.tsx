import { Select as BaseSelect, type SelectProps as BaseSelectProps } from 'trellislet/react/Select';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { SelectOption } from 'trellislet/react/Select';

export interface SelectProps extends BaseSelectProps {
  /** 選び直したときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Select({ sound, onValueChange, ...rest }: SelectProps) {
  const { emit } = useSound();
  return (
    <BaseSelect
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
