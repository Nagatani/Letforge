import type { SoundId } from './engine';
import type { MotionTheme } from './presets';

/** 操作と効果音の対応。Provider の `soundMap` で差し替えられる。 */
export const SOUND_EVENTS = {
  'press.primary': 'buttonPrimary',
  'press.secondary': 'buttonSecondary',
  'press.outline': 'buttonSecondary',
  'press.ghost': 'softTap',
  'press.danger': 'buttonPrimary',

  'toggle.on': 'toggleOn',
  'toggle.off': 'toggleOff',
  'check.on': 'checkboxOn',
  'check.off': 'checkboxOff',
  'choice.change': 'select',
  'file.add': 'attach',
  'step.up': 'increase',
  'step.down': 'decrease',
  'slide.change': 'typing',
  'tab.change': 'tabSwitch',
  'page.change': 'swipe',
  'sort.change': 'softTap',
  'disclosure.open': 'popupOpen',
  'disclosure.close': 'popupClose',
  'section.open': 'expand',
  'section.close': 'collapse',

  'modal.open': 'popupOpen',
  'modal.close': 'popupClose',
  'drawer.open': 'drawerOpen',
  'drawer.close': 'drawerClose',
  'alert.close': 'popupClose',

  'menu.select': 'softTap',
  'item.remove': 'trash',
  'toast.neutral': 'message',
  'toast.info': 'message',
  'toast.success': 'success',
  'toast.warning': 'warning',
  'toast.danger': 'error',
  'toast.close': 'vanish',

  /** `Motion` などで、要素を動かし始めたとき。実際の音は動きごとに決まる。 */
  'motion.start': 'appear',
} as const satisfies Record<string, SoundId>;

export type SoundEvent = keyof typeof SOUND_EVENTS;

/** 出入りの動きに合わせて替える音。ここにないものは `SOUND_EVENTS` の音のまま。 */
export const MOTION_EVENTS: Readonly<Partial<Record<MotionTheme, Partial<Record<SoundEvent, SoundId>>>>> = {
  // 弾んで現れ、縮んで消える
  soft: { 'modal.open': 'popIn', 'modal.close': 'popOut', 'toast.close': 'popOut' },
  // こま送りで、すべるように置かれる
  brutal: { 'modal.open': 'slideIn', 'modal.close': 'slideOut', 'toast.close': 'slideOut' },
  // 静かに現れ、薄れて消える
  formal: { 'modal.open': 'appear', 'modal.close': 'vanish' },
  wa: { 'modal.open': 'appear', 'modal.close': 'vanish' },
};

/** 操作ごとの音の差し替え。`null` なら鳴らさない。 */
export type SoundMap = Partial<Record<SoundEvent, SoundId | null>>;

/** 部品ごとの指定。`false` なら鳴らさない。 */
export type SoundSetting = SoundId | false;

const STRONG = 3;
const PRIORITY: Record<string, number> = { press: 0, menu: 1.5, modal: 2, drawer: 2, alert: 2, item: STRONG, toast: STRONG };

/** 部品の `sound` で指定された音の強さ。開閉などの付随する音には勝ち、結果の通知には譲る。 */
export const SPECIFIED = STRONG - 0.5;

/** `play()` で明示された音の強さ。どの操作の音よりも優先する。 */
export const EXPLICIT = STRONG + 1;

/** 同時に起きたとき、どちらの音を残すか。結果を伝える音ほど強い。 */
export const priorityOf = (event: SoundEvent): number =>
  // 通知を閉じただけの音で、ほかの結果の音を消さない
  event === 'toast.close' ? 1 : (PRIORITY[event.split('.')[0]!] ?? 1);
