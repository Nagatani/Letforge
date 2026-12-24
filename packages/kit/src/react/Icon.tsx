import type { ComponentType, ReactNode, SVGProps } from 'react';
import type { IconRole } from '../core/icons';
import { fitIcon, type IconVariant } from '../core/presets';
import { useLetforgeSnapshot } from './context';

type SvgProps = Omit<SVGProps<SVGSVGElement>, 'ref' | 'children' | 'viewBox' | 'color' | 'strokeWidth'>;

/** Glyphlet のアイコンが受け取る props。 */
export interface IconStyleProps extends SvgProps {
  size?: number | string;
  strokeWidth?: number | string;
  color?: string;
  variant?: IconVariant;
  /** 読み上げ用の名前。省略すると装飾扱いになる。 */
  title?: string;
}

/** `glyphlet/react/switchable` のアイコンは 6 種の描き方すべて、`glyphlet/react` のものは線画と Duotone に対応する。 */
export type IconComponent = ComponentType<Omit<IconStyleProps, 'variant'> & { variant?: 'outline' | 'duotone' }>;
export type IconSet = Partial<Record<IconRole, IconComponent>>;

export interface IconProps extends IconStyleProps {
  /** Glyphlet のアイコン。例：`TrashIcon` */
  of: IconComponent;
}

/** Glyphlet のアイコンを、現在のテーマの描き方で表示する。大きさは文字に合わせる。 */
export function Icon({ of, size = '1.15em', style, ...rest }: IconProps) {
  const { icon } = useLetforgeSnapshot().theme;
  const variant = rest.variant ?? icon.variant;
  // 対応していない描き方を渡されたアイコンは、線画で表示される
  const Glyph = of as ComponentType<IconStyleProps>;
  const fitted = fitIcon(variant, size);
  // SVG の属性には calc() や round() を書けないので、CSS で大きさを決める
  const box = fitted === size ? style : { width: fitted, height: fitted, ...style };
  return <Glyph strokeWidth={icon.strokeWidth} size={size} {...rest} variant={variant} style={box} />;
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
