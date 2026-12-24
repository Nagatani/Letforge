import { Pagination as BasePagination, type PaginationProps as BasePaginationProps } from 'trellislet/react/Pagination';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';

export interface PaginationProps extends BasePaginationProps {
  /** ページを移動したときの音。`false` で無音。 */
  sound?: SoundSetting;
}

export function Pagination({ sound, onPageChange, ...rest }: PaginationProps) {
  const { emit } = useSound();
  return (
    <BasePagination
      {...rest}
      onPageChange={(page) => {
        emit('page.change', sound);
        onPageChange?.(page);
      }}
    />
  );
}
