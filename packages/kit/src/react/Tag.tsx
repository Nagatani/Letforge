import { Tag as BaseTag, type TagProps as BaseTagProps } from 'trellislet/react/Tag';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface TagProps extends BaseTagProps {
  /** 取り除いたときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Tag({ sound, onRemove, ...rest }: TagProps) {
  const { emit } = useSound();
  return (
    <BaseTag
      {...rest}
      onRemove={
        onRemove &&
        (() => {
          emit('item.remove', sound);
          onRemove();
        })
      }
    />
  );
}
