import { Stepper as BaseStepper, type StepperProps as BaseStepperProps } from 'trellislet/react/Stepper';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { StepItem } from 'trellislet/react/Stepper';

export interface StepperProps extends BaseStepperProps {
  /** 前の段階へ戻ったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Stepper({ sound, onStepClick, ...rest }: StepperProps) {
  const { emit } = useSound();
  return (
    <BaseStepper
      {...rest}
      onStepClick={
        onStepClick &&
        ((index) => {
          emit('tab.change', sound);
          onStepClick(index);
        })
      }
    />
  );
}
