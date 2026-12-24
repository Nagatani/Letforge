import { useRef } from 'react';
import { Slider as BaseSlider, type SliderProps as BaseSliderProps } from 'trellislet/react/Slider';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

/** 動かしている間に鳴らす間隔の下限（ミリ秒）。 */
const INTERVAL = 60;

export interface SliderProps extends BaseSliderProps {
  /** 動かしたときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Slider({ sound, onValueChange, ...rest }: SliderProps) {
  const { emit } = useSound();
  const last = useRef(-INTERVAL);
  return (
    <BaseSlider
      {...rest}
      onValueChange={(value) => {
        const now = performance.now();
        if (now - last.current >= INTERVAL) {
          last.current = now;
          emit('slide.change', sound);
        }
        onValueChange?.(value);
      }}
    />
  );
}
