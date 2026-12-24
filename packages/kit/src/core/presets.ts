import type { SoundTheme } from './engine';

export type UiTheme = 'minimal' | 'soft' | 'brutal';
export type PresetName = 'minimal' | 'soft' | 'brutal';

export interface IconStyle {
  variant: 'outline' | 'duotone';
  /** 24px グリッド基準の線幅。 */
  strokeWidth: number;
}

export interface Preset {
  ui: UiTheme;
  icon: IconStyle;
  sound: SoundTheme;
}

/** 名前ひとつで、UI・アイコン・音の雰囲気が揃う組み合わせ。 */
export const PRESETS: Readonly<Record<PresetName, Preset>> = {
  minimal: { ui: 'minimal', icon: { variant: 'outline', strokeWidth: 1.75 }, sound: 'modern' },
  soft: { ui: 'soft', icon: { variant: 'duotone', strokeWidth: 2 }, sound: 'organic' },
  brutal: { ui: 'brutal', icon: { variant: 'outline', strokeWidth: 2.75 }, sound: 'retro' },
};

export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];
