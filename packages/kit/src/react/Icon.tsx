import type { ComponentType, ReactNode, SVGProps } from 'react';
import type { IconRole } from '../core/icons';
import { useLetforgeSnapshot } from './context';

type SvgProps = Omit<SVGProps<SVGSVGElement>, 'ref' | 'children' | 'viewBox' | 'color' | 'strokeWidth'>;

/** Glyphlet のアイコンが受け取る props。 */
export interface IconStyleProps extends SvgProps {
  size?: number | string;
  strokeWidth?: number | string;
  color?: string;
  variant?: 'outline' | 'duotone';
  /** 読み上げ用の名前。省略すると装飾扱いになる。 */
  title?: string;
}

export type IconComponent = ComponentType<IconStyleProps>;
export type IconSet = Partial<Record<IconRole, IconComponent>>;

export interface IconProps extends IconStyleProps {
  /** Glyphlet のアイコン。例：`TrashIcon` */
  of: IconComponent;
}

/** Glyphlet のアイコンを、現在のテーマの描き方で表示する。大きさは文字に合わせる。 */
export function Icon({ of: Glyph, size = '1.15em', ...rest }: IconProps) {
  const { variant, strokeWidth } = useLetforgeSnapshot().theme.icon;
  return <Glyph variant={variant} strokeWidth={strokeWidth} size={size} {...rest} />;
}

export interface IconLabelProps {
  icon: IconComponent;
  children: ReactNode;
  className?: string;
}

/** アイコンと文字を横に並べる。DataTable のセルなどに使う。 */
export function IconLabel({ icon, children, className }: IconLabelProps) {
  return (
    <span className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5em' }}>
      <Icon of={icon} style={{ flex: 'none' }} />
      {children}
    </span>
  );
}
