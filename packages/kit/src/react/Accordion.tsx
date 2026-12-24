import { useRef } from 'react';
import { Accordion as BaseAccordion, type AccordionProps as BaseAccordionProps } from 'trellislet/react/Accordion';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export type { AccordionItem } from 'trellislet/react/Accordion';

export interface AccordionProps extends BaseAccordionProps {
  /** 開閉したときの音。省略時は開くときと閉じるときで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Accordion({ sound, value, defaultValue, onValueChange, ...rest }: AccordionProps) {
  const { emit } = useSound();
  const inner = useRef(defaultValue ?? []);
  return (
    <BaseAccordion
      {...rest}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        const before = value ?? inner.current;
        inner.current = next;
        emit(next.some((item) => !before.includes(item)) ? 'disclosure.open' : 'disclosure.close', sound);
        onValueChange?.(next);
      }}
    />
  );
}
