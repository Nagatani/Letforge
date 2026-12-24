import { useRef } from 'react';
import { FileUpload as BaseFileUpload, type FileUploadProps as BaseFileUploadProps } from 'trellislet/react/FileUpload';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface FileUploadProps extends BaseFileUploadProps {
  /** 選んだとき、取り消したとき、受け付けなかったときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function FileUpload({ sound, value, defaultValue, onValueChange, onReject, ...rest }: FileUploadProps) {
  const { emit } = useSound();
  const inner = useRef(defaultValue ?? []);
  return (
    <BaseFileUpload
      {...rest}
      value={value}
      defaultValue={defaultValue}
      onValueChange={(next) => {
        const before = value ?? inner.current;
        inner.current = next;
        emit(next.length < before.length ? 'item.remove' : 'choice.change', sound);
        onValueChange?.(next);
      }}
      onReject={(rejected) => {
        emit('toast.danger', sound);
        onReject?.(rejected);
      }}
    />
  );
}
