import type { IconVariant, PresetName, SoundTheme } from '@letforge/kit';

export const PRESET_LABEL: Record<PresetName, string> = {
  minimal: 'Minimal',
  soft: 'Soft',
  brutal: 'Brutal',
  formal: 'Formal',
  classic: 'Classic',
  cyber: 'Cyber',
  wa: 'Wa',
  showa: 'Showa',
};

export const ICON_LABEL: Record<IconVariant, string> = {
  outline: 'Outline',
  duotone: 'Duotone',
  modern: 'Modern',
  organic: 'Organic',
  retro: 'Retro 8-bit',
  cyberpunk: 'Cyberpunk',
  wa: 'Wa',
  showa: 'Showa',
};

/** 線幅を変えられる描き方か。ドット絵と切り絵には線がない。 */
export const hasStroke = (variant: IconVariant) => variant !== 'retro' && variant !== 'wa';

export const SOUND_LABEL: Record<SoundTheme, string> = {
  modern: 'Modern',
  organic: 'Organic',
  retro: 'Retro 8-bit',
  cyberpunk: 'Cyberpunk',
  felt: 'Felt',
  mechanical: 'Mechanical',
  wa: 'Wa',
  crystal: 'Crystal',
  vintage: 'Vintage',
  dream: 'Dream',
};
