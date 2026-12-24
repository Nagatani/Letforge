import { Switch as BaseSwitch, type SwitchProps as BaseSwitchProps } from 'trellislet/react/Switch';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface SwitchProps extends BaseSwitchProps {
  /** 切り替えたときの音。省略時はオンとオフで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Switch({ sound, onCheckedChange, ...rest }: SwitchProps) {
  const { emit } = useSound();
  return (
    <BaseSwitch
      {...rest}
      onCheckedChange={(checked) => {
        emit(checked ? 'toggle.on' : 'toggle.off', sound);
        onCheckedChange?.(checked);
      }}
    />
  );
}
