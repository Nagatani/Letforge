import { useMemo } from 'react';
import { ToastProvider, useToast as useBaseToast, type ToastOptions as BaseToastOptions } from 'trellislet/react/Toast';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';
import { roleIcon } from './role-icon';

export { ToastProvider };

export interface ToastOptions extends BaseToastOptions {
  /** 出したときの音。省略時は variant に応じた音、`false` で閉じるときも無音。loading 中は鳴らさない。 */
  sound?: SoundSetting;
}

export interface ToastApi {
  toast: (options: ToastOptions) => string;
  dismiss: (id: string) => void;
}

/** 通知を出す。variant に合う音とアイコンが付く。 */
export function useToast(): ToastApi {
  const { toast, dismiss } = useBaseToast();
  const { emit } = useSound();
  return useMemo(
    () => ({
      dismiss,
      toast({ sound, ...options }) {
        const { variant = 'neutral', loading, icon = roleIcon(variant === 'neutral' ? 'info' : variant) } = options;
        if (!loading) emit(`toast.${variant}`, sound);
        return toast({
          ...options,
          icon,
          onClose(reason) {
            // 時間が来て消えるときは、作業の邪魔をしないよう鳴らさない
            if (reason !== 'timeout') emit('toast.close', sound === false ? false : undefined);
            options.onClose?.(reason);
          },
        });
      },
    }),
    [toast, dismiss, emit],
  );
}
