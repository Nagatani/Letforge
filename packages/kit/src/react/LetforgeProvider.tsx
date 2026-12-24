import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createController, type ControllerOptions } from '../core/controller';
import { IconSetProvider } from 'trellislet/react/IconSetProvider';
import { ControllerContext, useLetforgeSnapshot } from './context';
import { uiIcons } from './ui-icons';

export interface LetforgeProviderProps extends ControllerOptions {
  children: ReactNode;
}

/** 部品が内側で使うアイコンも、現在の描き方に合わせる。 */
function UiIcons({ children }: { children: ReactNode }) {
  const { variant } = useLetforgeSnapshot().theme.icon;
  return <IconSetProvider icons={uiIcons[variant]}>{children}</IconSetProvider>;
}

/**
 * UI・アイコン・音のテーマをまとめて供給する。アプリの根元で一度だけ使う。
 * `children` 以外の props は最初の描画でだけ読む。あとから変えるには `useLetforge()` を使う。
 */
export function LetforgeProvider({ children, ...options }: LetforgeProviderProps) {
  const [controller] = useState(() => createController(options));
  useLayoutEffect(() => controller.connect(), [controller]);
  return (
    <ControllerContext value={controller}>
      <UiIcons>{children}</UiIcons>
    </ControllerContext>
  );
}
