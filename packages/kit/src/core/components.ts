import type { SoundEvent } from './events';
import type { IconRole } from './icons';

export interface ComponentMeta {
  label: string;
  /** 操作したときに鳴る音。 */
  events: readonly SoundEvent[];
  /** 自動で入るアイコン。 */
  roles: readonly IconRole[];
  /** 一緒に使うことの多い Glyphlet のアイコン。 */
  related: readonly string[];
}

/** 部品ごとの、音とアイコンの関係。CLI の `--with-sound` `--with-icons` と一覧表示の元になる。 */
export const COMPONENTS = {
  button: {
    label: 'ボタン',
    events: ['press.primary', 'press.secondary', 'press.outline', 'press.ghost', 'press.danger'],
    roles: [],
    related: ['plus', 'arrow-right'],
  },
  'icon-button': { label: 'アイコンボタン', events: ['press.ghost'], roles: [], related: ['pencil', 'trash', 'x'] },
  badge: { label: 'バッジ', events: [], roles: [], related: [] },
  tag: { label: 'タグ', events: ['item.remove'], roles: [], related: ['tag'] },
  avatar: { label: 'アバター', events: [], roles: [], related: [] },
  'text-input': {
    label: 'テキスト入力',
    events: [],
    roles: ['search', 'email', 'password', 'tel', 'url'],
    related: [],
  },
  textarea: { label: '複数行入力', events: [], roles: [], related: [] },
  select: { label: 'セレクト', events: ['choice.change'], roles: [], related: [] },
  checkbox: { label: 'チェックボックス', events: ['check.on', 'check.off'], roles: [], related: [] },
  switch: { label: 'スイッチ', events: ['toggle.on', 'toggle.off'], roles: [], related: [] },
  'radio-group': { label: 'ラジオボタン', events: ['choice.change'], roles: [], related: [] },
  slider: { label: 'スライダー', events: ['slide.change'], roles: [], related: [] },
  modal: { label: 'モーダル', events: ['modal.open', 'modal.close'], roles: [], related: [] },
  drawer: { label: 'ドロワー', events: ['drawer.open', 'drawer.close'], roles: [], related: ['menu'] },
  toast: {
    label: 'トースト',
    events: ['toast.neutral', 'toast.success', 'toast.warning', 'toast.danger'],
    roles: ['info', 'success', 'warning', 'danger'],
    related: [],
  },
  tooltip: { label: 'ツールチップ', events: [], roles: [], related: ['help-circle'] },
  alert: {
    label: 'アラート',
    events: ['alert.close'],
    roles: ['info', 'success', 'warning', 'danger'],
    related: [],
  },
  skeleton: { label: 'スケルトン', events: [], roles: [], related: [] },
  'progress-bar': { label: 'プログレスバー', events: [], roles: [], related: [] },
  tabs: { label: 'タブ', events: ['tab.change'], roles: [], related: [] },
  accordion: { label: 'アコーディオン', events: ['disclosure.open', 'disclosure.close'], roles: [], related: [] },
  card: { label: 'カード', events: [], roles: [], related: [] },
  'data-table': {
    label: 'データテーブル',
    events: ['sort.change', 'page.change'],
    roles: ['search', 'sort', 'asc', 'desc'],
    related: [],
  },
  pagination: { label: 'ページ送り', events: ['page.change'], roles: [], related: [] },
  'command-palette': { label: 'コマンドパレット', events: ['modal.open', 'modal.close'], roles: [], related: [] },
} as const satisfies Record<string, ComponentMeta>;

export type ComponentName = keyof typeof COMPONENTS;
