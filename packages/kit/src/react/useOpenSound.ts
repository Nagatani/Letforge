import { useEffect, useRef } from 'react';
import type { SoundEvent, SoundSetting } from '../core/events';
import { useSound } from './context';

/** 開閉が切り替わったときに音を鳴らす。開いた状態で現れたときも鳴らす。 */
export function useOpenSound(open: boolean, opened: SoundEvent, closed: SoundEvent, setting?: SoundSetting): void {
  const { emit } = useSound();
  const before = useRef(false);
  useEffect(() => {
    if (before.current === open) return;
    before.current = open;
    emit(open ? opened : closed, setting);
  }, [open, opened, closed, setting, emit]);
}
