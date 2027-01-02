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
    events: ['press.primary', 'press.secondary', 'press.outline', 'press.ghost', 'press.danger', 'toggle.on', 'toggle.off'],
    roles: [],
    related: ['plus', 'arrow-right'],
  },
  'icon-button': { label: 'アイコンボタン', events: ['press.ghost', 'toggle.on', 'toggle.off'], roles: [], related: ['pencil', 'trash', 'x'] },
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
    events: ['toast.neutral', 'toast.info', 'toast.success', 'toast.warning', 'toast.danger', 'toast.close'],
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
  accordion: { label: 'アコーディオン', events: ['section.open', 'section.close'], roles: [], related: [] },
  card: { label: 'カード', events: [], roles: [], related: [] },
  'data-table': {
    label: 'データテーブル',
    events: ['sort.change', 'page.change', 'check.on', 'check.off'],
    roles: ['search', 'sort', 'asc', 'desc'],
    related: [],
  },
  pagination: { label: 'ページ送り', events: ['page.change'], roles: [], related: [] },
  'command-palette': { label: 'コマンドパレット', events: ['modal.open', 'modal.close'], roles: [], related: [] },
  'button-group': { label: 'ボタングループ', events: [], roles: [], related: [] },
  menu: { label: 'メニュー', events: ['disclosure.open', 'disclosure.close', 'menu.select'], roles: [], related: [] },
  link: { label: 'リンク', events: [], roles: [], related: [] },
  kbd: { label: 'キー表示', events: [], roles: [], related: [] },
  divider: { label: '区切り線', events: [], roles: [], related: [] },
  'number-input': { label: '数値入力', events: ['step.up', 'step.down'], roles: [], related: [] },
  combobox: { label: '検索できる選択欄', events: ['choice.change'], roles: [], related: [] },
  'tag-input': { label: '複数入力', events: ['choice.change', 'item.remove'], roles: [], related: [] },
  calendar: { label: 'カレンダー', events: ['choice.change'], roles: [], related: [] },
  'date-picker': { label: '日付入力', events: ['choice.change'], roles: [], related: [] },
  'date-range-picker': { label: '期間入力', events: ['choice.change'], roles: [], related: [] },
  'time-input': { label: '時刻入力', events: ['choice.change'], roles: [], related: [] },
  'file-upload': { label: 'ファイル選択', events: ['file.add', 'item.remove', 'toast.danger'], roles: [], related: [] },
  'pin-input': { label: '確認コード', events: ['slide.change'], roles: [], related: [] },
  'segmented-control': { label: 'セグメント', events: ['choice.change'], roles: [], related: [] },
  'error-summary': { label: '誤りのまとめ', events: [], roles: [], related: [] },
  'form-section': { label: 'フォームの項目群', events: [], roles: [], related: [] },
  banner: { label: 'バナー', events: ['alert.close'], roles: [], related: [] },
  'confirm-dialog': { label: '確認ダイアログ', events: ['modal.open', 'modal.close'], roles: [], related: [] },
  popover: { label: 'ポップオーバー', events: ['disclosure.open', 'disclosure.close'], roles: [], related: [] },
  'empty-state': { label: '空の状態', events: [], roles: [], related: [] },
  spinner: { label: 'スピナー', events: [], roles: [], related: [] },
  breadcrumb: { label: 'パンくずリスト', events: [], roles: [], related: [] },
  stepper: { label: '手順', events: ['tab.change'], roles: [], related: [] },
  timeline: { label: 'タイムライン', events: [], roles: [], related: [] },
  'tree-view': { label: 'ツリー', events: ['choice.change', 'section.open', 'section.close'], roles: [], related: [] },
  'side-nav': { label: 'サイドメニュー', events: ['tab.change'], roles: [], related: [] },
  'page-header': { label: 'ページの見出し', events: [], roles: [], related: [] },
  stat: { label: '数値', events: [], roles: [], related: [] },
  'description-list': { label: '項目と内容', events: [], roles: [], related: [] },
  'ledger-table': { label: '明細表', events: [], roles: [], related: [] },
  'approval-stamps': { label: '押印欄', events: [], roles: [], related: [] },
  'clause-list': { label: '条文', events: [], roles: [], related: [] },
  stack: { label: '縦の並び', events: [], roles: [], related: [] },
  inline: { label: '横の並び', events: [], roles: [], related: [] },
  grid: { label: '格子の並び', events: [], roles: [], related: [] },
  container: { label: '画面の外枠', events: [], roles: [], related: [] },
  heading: { label: '見出し', events: [], roles: [], related: [] },
  text: { label: '本文・強調', events: [], roles: [], related: [] },
  prose: { label: '文章', events: [], roles: [], related: [] },
  'document-sheet': { label: '書類の紙面', events: [], roles: [], related: [] },
} as const satisfies Record<string, ComponentMeta>;

export type ComponentName = keyof typeof COMPONENTS;
