import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createController, type ControllerOptions } from '../core/controller';
import { ControllerContext } from './context';

export interface LetforgeProviderProps extends ControllerOptions {
  children: ReactNode;
}

/**
 * UI・アイコン・音のテーマをまとめて供給する。アプリの根元で一度だけ使う。
 * `children` 以外の props は最初の描画でだけ読む。あとから変えるには `useLetforge()` を使う。
 */
export function LetforgeProvider({ children, ...options }: LetforgeProviderProps) {
  const [controller] = useState(() => createController(options));
  useLayoutEffect(() => controller.connect(), [controller]);
  return <ControllerContext value={controller}>{children}</ControllerContext>;
}
