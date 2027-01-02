import { DataTable as BaseDataTable, type DataTableProps as BaseDataTableProps, type RowKey } from 'trellislet/react/DataTable';
import type { SoundSetting } from '../core/events';
import { useSound } from './context';
import { roleIcon } from './role-icon';

export type {
  DataTableColumn, DataTableColumnVisibility, DataTableIcons, DataTableSelection, DataTableServer, DataTableState, RowKey, SortState, SortValue,
} from 'trellislet/react/DataTable';

export interface DataTableProps<Row> extends BaseDataTableProps<Row> {
  /** 並べ替え・ページ移動・行の選択の音。`false` で無音。 */
  sound?: SoundSetting;
}

const countOf = (selected: readonly RowKey[] | 'all') => (selected === 'all' ? Infinity : selected.length);

/** 検索と並べ替えのアイコンは、現在のテーマの描き方になる。`icons` で一部だけ差し替えられる。 */
export function DataTable<Row>({ sound, icons, selection, onSortChange, onPageChange, ...rest }: DataTableProps<Row>) {
  const { emit } = useSound();
  return (
    <BaseDataTable
      {...rest}
      {...(selection && {
        selection: {
          ...selection,
          onChange: (next: RowKey[] | 'all') => {
            emit(countOf(next) > countOf(selection.selected) ? 'check.on' : 'check.off', sound);
            selection.onChange(next);
          },
        },
      })}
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
