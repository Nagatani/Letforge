import { useRef } from 'react';
import { NumberInput as BaseNumberInput, type NumberInputProps as BaseNumberInputProps } from 'trellislet/react/NumberInput';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface NumberInputProps extends BaseNumberInputProps {
  /** 値が変わったときの音。省略時は、増えたか減ったかで変わる。`false` で無音。 */
  sound?: SoundSetting;
}

export function NumberInput({ sound, value, defaultValue, onValueChange, ...rest }: NumberInputProps) {
  const { emit } = useSound();
  const inner = useRef(defaultValue ?? null);
  return (
    <BaseNumberInput
      {...rest}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        const before = value === undefined ? inner.current : value;
        inner.current = next;
        // 空欄は、どの数よりも小さいとみなす
        emit((next ?? -Infinity) > (before ?? -Infinity) ? 'step.up' : 'step.down', sound);
        onValueChange?.(next);
      }}
    />
  );
}
