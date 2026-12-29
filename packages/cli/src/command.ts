/** コマンドの文字列を組み立てる。ブラウザでも動くように、Node.js の API は使わない。 */
import type { Format } from './names.ts';

export interface AddOptions {
  components: readonly string[];
  format: Format;
  sound: boolean;
  icons: boolean;
  /** 追加でコピーするアイコンの名前。 */
  extraIcons?: readonly string[];
  /** コピーするアニメーションの名前。 */
  animations?: readonly string[];
  /** 要素を動かすプリセットを含めるか。 */
  motion?: boolean;
  /** 画面の校正パネルを含めるか。 */
  inspector?: boolean;
  /** コピーする画面のひな形の名前。 */
  templates?: readonly string[];
}

/** `add` コマンドを組み立てる。`runner` は `npx <URL>` など、CLI を呼び出す部分。 */
export function buildAddCommand(
  runner: string,
  { components, format, sound, icons, extraIcons = [], animations = [], motion = false, inspector = false, templates = [] }: AddOptions,
): string {
  return [
    runner,
    'add',
    ...components,
    `--format ${format}`,
    sound && '--with-sound',
    icons && '--with-icons',
    extraIcons.length > 0 && `--icons ${extraIcons.join(',')}`,
    animations.length > 0 && `--animations ${animations.join(',')}`,
    motion && '--with-motion',
    inspector && '--with-inspector',
    templates.length > 0 && `--templates ${templates.join(',')}`,
  ]
    .filter(Boolean)
    .join(' ');
}
