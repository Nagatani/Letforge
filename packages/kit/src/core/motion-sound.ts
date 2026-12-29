/** 要素を動かす Glyphlet のプリセットと、拍の合う効果音の対応。`--with-motion` と `--with-sound` を両方付けたときだけ使う。 */
import {
  animate,
  motionPresets,
  type MotionControls,
  type MotionName,
  type MotionOptions,
  type MotionSource,
  type MotionTarget,
} from 'glyphlet/motion';
import type { Controller } from './controller';
import type { SoundId } from './engine';
import type { SoundSetting } from './events';

/** くり返しの動きには音を付けない。鳴り続けて耳に付くため。 */
type SilentName = 'spin' | 'float' | 'sway' | 'breathe' | 'blink';

export const MOTION_SOUNDS: Readonly<Record<Exclude<MotionName, SilentName>, SoundId>> = {
  'fade-in': 'appear',
  'fade-up': 'appear',
  'fade-down': 'appear',
  'fade-left': 'appear',
  'fade-right': 'appear',
  'slide-up': 'slideIn',
  'slide-down': 'slideIn',
  'slide-left': 'slideIn',
  'slide-right': 'slideIn',
  'zoom-in': 'zoomIn',
  'pop-in': 'popIn',
  'drop-in': 'dropIn',
  'rotate-in': 'flip',
  'flip-in': 'flip',
  'blur-in': 'appear',
  'wipe-in': 'slideIn',

  'fade-out': 'vanish',
  'fade-out-up': 'vanish',
  'fade-out-down': 'vanish',
  'fade-out-left': 'vanish',
  'fade-out-right': 'vanish',
  'slide-out-up': 'slideOut',
  'slide-out-down': 'slideOut',
  'slide-out-left': 'slideOut',
  'slide-out-right': 'slideOut',
  'zoom-out': 'zoomOut',
  'pop-out': 'popOut',
  'rotate-out': 'flip',
  'flip-out': 'flip',
  'blur-out': 'vanish',
  'wipe-out': 'slideOut',

  pulse: 'pulse',
  heartbeat: 'heartbeat',
  bounce: 'bounce',
  shake: 'shake',
  nod: 'heartbeat',
  wiggle: 'shake',
  tada: 'tada',
  jelly: 'jelly',
  flash: 'flash',
};

const GROUP_SOUNDS = { enter: 'appear', exit: 'vanish', attention: 'pulse', loop: null } as const;

/** 動きに合う音。自作のプリセットは、登場・退場・注目の区分で決める。くり返しの動きなら `null`。 */
export function motionSound(preset: MotionSource): SoundId | null {
  if (typeof preset !== 'string') return GROUP_SOUNDS[preset.group];
  return Object.hasOwn(motionPresets, preset) ? ((MOTION_SOUNDS as Partial<Record<string, SoundId>>)[preset] ?? null) : null;
}

/** `true` なら動きに合う音、名前ならその音。省略時と `false` は無音。 */
export type MotionSoundSetting = SoundSetting | true;

/** 動き始めるときに音を鳴らす指定を加える。もとの `onStart` も呼ぶ。 */
export function withMotionSound<T extends Pick<MotionOptions, 'onStart'>>(
  { emit }: Pick<Controller, 'emit'>,
  preset: MotionSource,
  setting: MotionSoundSetting | undefined,
  options: T = {} as T,
): T {
  const sound = setting === true ? motionSound(preset) : setting;
  if (!sound) return options;
  return {
    ...options,
    onStart: () => {
      emit('motion.start', sound);
      options.onStart?.();
    },
  };
}

export interface SoundMotionOptions extends MotionOptions {
  /** `true` で動きに合う音、名前を渡すとその音。`animateWithSound()` での既定値は `true`、`useMotion()` では無音 */
  sound?: MotionSoundSetting;
}

/**
 * 動きと音を同時に出す `animate()` を作る。
 *
 * ```ts
 * const animateWithSound = createSoundMotion(letforge);
 * animateWithSound(card, 'pop-in');
 * animateWithSound(form, 'shake', { sound: 'error' });
 * ```
 */
export const createSoundMotion =
  (controller: Pick<Controller, 'emit'>) =>
  (target: MotionTarget, preset: MotionSource, { sound = true, ...options }: SoundMotionOptions = {}): MotionControls =>
    animate(target, preset, withMotionSound(controller, preset, sound, options));
