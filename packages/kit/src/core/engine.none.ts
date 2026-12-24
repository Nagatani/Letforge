/** 効果音なしの実装。`letforge add <部品> --with-sound` を実行すると、音の出る実装に置き換わる。 */
export type SoundId = string;
export type SoundTheme = string;

export interface SoundPort {
  play(sound: SoundId): boolean;
  setTheme(theme: SoundTheme): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
}

export const SOUND_THEMES: readonly SoundTheme[] = [];
export const engine: SoundPort | null = null;
