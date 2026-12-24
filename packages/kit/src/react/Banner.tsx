import { Banner as BaseBanner, type BannerProps as BaseBannerProps } from 'trellislet/react/Banner';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface BannerProps extends BaseBannerProps {
  /** 閉じたときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Banner({ sound, onClose, ...rest }: BannerProps) {
  const { emit } = useSound();
  return (
    <BaseBanner
      {...rest}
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
