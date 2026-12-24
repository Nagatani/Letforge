import { RadioGroup as BaseRadioGroup, type RadioGroupProps as BaseRadioGroupProps } from 'trellislet/react/RadioGroup';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { RadioOption } from 'trellislet/react/RadioGroup';

export interface RadioGroupProps extends BaseRadioGroupProps {
  /** 選び直したときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function RadioGroup({ sound, onValueChange, ...rest }: RadioGroupProps) {
  const { emit } = useSound();
  return (
    <BaseRadioGroup
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
