import { createController, type Controller, type ControllerOptions } from '../core/controller';
import { connectIcons } from './connect-icons';
import { connectSounds } from './connect-sounds';
import { defineIcon } from './lf-icon';

export * from '../core/index';
export { connectIcons, connectSounds, defineIcon };

export interface StartOptions extends ControllerOptions {
  /** 音とアイコンを付ける範囲。省略時はページ全体。 */
  root?: Document | HTMLElement;
}

export interface Letforge extends Controller {
  /** 音とアイコンの連動を止める。 */
  stop(): void;
}

/**
 * `tl-*` 要素に、テーマ・音・アイコンの連動を付ける。ページで一度だけ呼ぶ。
 *
 * ```ts
 * const letforge = startLetforge({ initial: { preset: 'soft' } });
 * letforge.setPreset('brutal');
 * ```
 */
export function startLetforge({ root = document, ...options }: StartOptions = {}): Letforge {
  const controller = createController(options);
  defineIcon(controller);
  const stops = [
    controller.connect(root instanceof HTMLElement ? root : undefined),
    connectSounds(root, controller),
    connectIcons(root),
  ];
  return {
    ...controller,
    stop() {
      for (const stop of stops) stop();
    },
  };
}
