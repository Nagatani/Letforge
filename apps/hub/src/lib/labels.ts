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
};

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
