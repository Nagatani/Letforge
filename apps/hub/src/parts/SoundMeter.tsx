import { useLetforge } from '@letforge/kit/react';
import { sounds, SOUNDS, type SoundId } from 'plucklet';
import { useEffect, useState, type CSSProperties } from 'react';
import { SOUND_LABEL } from '../lib/labels';

/** 直前に鳴った音を目でも確かめられる表示。 */
export function SoundMeter() {
  const { sound: theme } = useLetforge();
  const [last, setLast] = useState<{ sound: SoundId; duration: number; count: number }>();
  useEffect(
    () => sounds.on('play', ({ sound, duration }) => setLast((prev) => ({ sound, duration, count: (prev?.count ?? 0) + 1 }))),
    [],
  );
  if (!last) return null;
  return (
    <div key={last.count} className="meter" aria-hidden="true" style={{ '--length': `${last.duration}s` } as CSSProperties}>
      <span className="meter-bars">
        <i /><i /><i /><i /><i />
      </span>
      {SOUNDS[last.sound].label}（{SOUND_LABEL[theme]}）
    </div>
  );
}
