import { Modal as BaseModal, type ModalProps as BaseModalProps } from 'trellislet/react/Modal';
import type { SoundSetting } from '../core/events';
import { useOpenSound } from './useOpenSound';

export interface ModalProps extends BaseModalProps {
  /** 開閉したときの音。省略時は開くときと閉じるときで別の音、`false` で無音。 */
  sound?: SoundSetting;
}

export function Modal({ sound, ...rest }: ModalProps) {
  useOpenSound(rest.open, 'modal.open', 'modal.close', sound);
  return <BaseModal {...rest} />;
}
