import { DataTable as BaseDataTable, type DataTableProps as BaseDataTableProps } from 'trellislet/react/DataTable';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';
import { roleIcon } from './role-icon';

export type { DataTableColumn, DataTableIcons, SortState, SortValue } from 'trellislet/react/DataTable';

export interface DataTableProps<Row> extends BaseDataTableProps<Row> {
  /** 並べ替えとページ移動の音。`false` で無音。 */
  sound?: SoundSetting;
}

/** 検索と並べ替えのアイコンは、現在のテーマの描き方になる。`icons` で一部だけ差し替えられる。 */
export function DataTable<Row>({ sound, icons, onSortChange, onPageChange, ...rest }: DataTableProps<Row>) {
  const { emit } = useSound();
  return (
    <BaseDataTable
      {...rest}
      icons={{
        search: roleIcon('search'),
        sort: roleIcon('sort'),
        asc: roleIcon('asc'),
        desc: roleIcon('desc'),
        ...icons,
      }}
      onSortChange={(sort) => {
        emit('sort.change', sound);
        onSortChange?.(sort);
      }}
      onPageChange={(page) => {
        emit('page.change', sound);
        onPageChange?.(page);
      }}
    />
  );
}
