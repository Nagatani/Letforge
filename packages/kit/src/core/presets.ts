import type { SoundTheme } from './engine';

export type UiTheme = 'minimal' | 'soft' | 'brutal' | 'formal' | 'classic' | 'cyber';
export type PresetName = UiTheme;

/** アイコンの描き方。後ろの 4 つは、同じ名前の音色に合わせて描いたセット。 */
export const ICON_VARIANTS = ['outline', 'duotone', 'modern', 'organic', 'retro', 'cyberpunk'] as const;
export type IconVariant = (typeof ICON_VARIANTS)[number];

/** 描き方だけを変えたときの線幅。ここにないものは、プリセットの線幅を引き継ぐ。`retro` はドット絵なので使わない。 */
export const VARIANT_STROKE: Partial<Record<IconVariant, number>> = { modern: 1.5, organic: 1.75, cyberpunk: 1.75 };

export interface IconStyle {
  variant: IconVariant;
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
  formal: { ui: 'formal', icon: { variant: 'outline', strokeWidth: 1.5 }, sound: 'modern' },
  classic: { ui: 'classic', icon: { variant: 'organic', strokeWidth: 1.75 }, sound: 'organic' },
  cyber: { ui: 'cyber', icon: { variant: 'cyberpunk', strokeWidth: 1.75 }, sound: 'cyberpunk' },
};

export const PRESET_NAMES = Object.keys(PRESETS) as PresetName[];
