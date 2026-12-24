import { SegmentedControl as BaseSegmentedControl, type SegmentedControlProps as BaseSegmentedControlProps } from 'trellislet/react/SegmentedControl';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { SegmentedOption } from 'trellislet/react/SegmentedControl';

export interface SegmentedControlProps extends BaseSegmentedControlProps {
  /** 選び直したときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function SegmentedControl({ sound, onValueChange, ...rest }: SegmentedControlProps) {
  const { emit } = useSound();
  return (
    <BaseSegmentedControl
      {...rest}
      onValueChange={(value) => {
        emit('choice.change', sound);
        onValueChange?.(value);
      }}
    />
  );
}
