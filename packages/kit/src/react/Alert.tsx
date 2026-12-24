import { Alert as BaseAlert, type AlertProps as BaseAlertProps } from 'trellislet/react/Alert';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';
import { roleIcon } from './role-icon';

export interface AlertProps extends BaseAlertProps {
  /** 閉じたときの音。`false` で無音。 */
  sound?: SoundSetting;
}

/** `icon` を省くと、variant に合うアイコンが現在のテーマの描き方で入る。 */
export function Alert({ sound, variant = 'info', icon = roleIcon(variant), onClose, ...rest }: AlertProps) {
  const { emit } = useSound();
  return (
    <BaseAlert
      {...rest}
      variant={variant}
      icon={icon}
      onClose={
        onClose &&
        (() => {
          emit('alert.close', sound);
          onClose();
        })
      }
    />
  );
}
