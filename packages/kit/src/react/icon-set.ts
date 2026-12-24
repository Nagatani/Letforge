/**
 * Glyphlet との接点。部品に自動で入るアイコンを import するのは、このファイルだけにする。
 * CLI は、導入した部品が使う分だけに絞って書き出す。
 */
import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircleIcon,
  ChevronsUpDownIcon,
  InfoIcon,
  LinkIcon,
  LockIcon,
  MailIcon,
  PhoneIcon,
  SearchIcon,
  XCircleIcon,
} from 'glyphlet/react/switchable';
import type { IconSet } from './Icon';

export const iconSet: IconSet = {
  info: InfoIcon,
  success: CheckCircleIcon,
  warning: AlertTriangleIcon,
  danger: XCircleIcon,
  search: SearchIcon,
  sort: ChevronsUpDownIcon,
  asc: ArrowUpIcon,
  desc: ArrowDownIcon,
  email: MailIcon,
  password: LockIcon,
  tel: PhoneIcon,
  url: LinkIcon,
};
