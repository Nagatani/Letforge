import { ConfirmDialog as BaseConfirmDialog, type ConfirmDialogProps as BaseConfirmDialogProps } from 'trellislet/react/ConfirmDialog';
import type { SoundSetting } from '../core/events';
import { useOpenSound } from './useOpenSound';

export interface ConfirmDialogProps extends BaseConfirmDialogProps {
  /** 開閉したときの音。省略時は開くときと閉じるときで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function ConfirmDialog({ sound, ...rest }: ConfirmDialogProps) {
  useOpenSound(rest.open, 'modal.open', 'modal.close', sound);
  return <BaseConfirmDialog {...rest} />;
}
