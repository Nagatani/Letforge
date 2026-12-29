import type { MotionControls, MotionSource } from 'glyphlet/motion';
import {
  Motion as BaseMotion,
  Presence as BasePresence,
  useMotion as useBaseMotion,
  type MotionProps as BaseMotionProps,
  type PresenceProps as BasePresenceProps,
} from 'glyphlet/motion/react';
import { useCallback } from 'react';
import { withMotionSound, type MotionSoundSetting, type SoundMotionOptions } from '../core/motion-sound';
import { useSound } from './context';

export interface MotionProps extends BaseMotionProps {
  /** `sound` だけで動きに合う音、名前を渡すとその音が、動き始めるときに鳴る。省略時は無音。 */
  sound?: MotionSoundSetting;
}

/** 中身に動きを付ける。`sound` を付けると、拍の合う音も鳴る。 */
export function Motion({ sound, options, ...rest }: MotionProps) {
  return <BaseMotion {...rest} options={withMotionSound(useSound(), rest.preset, sound, options)} />;
}

export interface PresenceProps extends BasePresenceProps {
  /** `sound` だけで、登場と退場のそれぞれに合う音が鳴る。省略時は無音。 */
  sound?: MotionSoundSetting;
}

/** 表示と非表示に、登場と退場の動きを付ける。`sound` を付けると音も鳴る。 */
export function Presence({ sound, enter = 'fade-in', exit = 'fade-out', options, exitOptions, ...rest }: PresenceProps) {
  const controller = useSound();
  return (
    <BasePresence
      {...rest}
      enter={enter}
      exit={exit}
      options={withMotionSound(controller, enter, sound, options)}
      exitOptions={withMotionSound(controller, exit, sound, exitOptions)}
    />
  );
}

/** 好きなときに動かす。`play('shake', { sound: true })` で音も鳴る。 */
export function useMotion<T extends Element = HTMLElement>() {
  const { ref, play: playBase } = useBaseMotion<T>();
  const controller = useSound();
  const play = useCallback(
    (preset: MotionSource, { sound, ...options }: SoundMotionOptions = {}): MotionControls =>
      playBase(preset, withMotionSound(controller, preset, sound, options)),
    [playBase, controller],
  );
  return { ref, play };
}
