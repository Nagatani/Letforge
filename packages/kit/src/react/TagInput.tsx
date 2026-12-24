import { useRef } from 'react';
import { TagInput as BaseTagInput, type TagInputProps as BaseTagInputProps } from 'trellislet/react/TagInput';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface TagInputProps extends BaseTagInputProps {
  /** 加えたときと消したときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function TagInput({ sound, value, defaultValue, onValueChange, ...rest }: TagInputProps) {
  const { emit } = useSound();
  const inner = useRef(defaultValue ?? []);
  return (
    <BaseTagInput
      {...rest}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        const before = value ?? inner.current;
        inner.current = next;
        emit(next.length < before.length ? 'item.remove' : 'choice.change', sound);
        onValueChange?.(next);
      }}
    />
  );
}
