/** コマンドの文字列を組み立てる。ブラウザでも動くように、Node.js の API は使わない。 */
import type { Format } from './names.ts';

/** いつも最新版を指す URL。書き込んだ指示書や CI の設定が、版を上げても古くならない。 */
export const LATEST = 'https://nagatani.github.io/Letforge/letforge.tgz';

/** その版の tarball。次の版が出ても消えない。 */
export const releaseUrl = (version: string): string => `https://github.com/Nagatani/Letforge/releases/download/v${version}/letforge-${version}.tgz`;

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
  /** 自分で作ったテーマのコード。 */
  theme?: string | undefined;
}

/** `add` コマンドを組み立てる。`runner` は `npx <URL>` など、CLI を呼び出す部分。 */
export function buildAddCommand(
  runner: string,
  { components, format, sound, icons, extraIcons = [], animations = [], motion = false, inspector = false, templates = [], theme }: AddOptions,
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
    theme && `--theme ${theme}`,
  ]
    .filter(Boolean)
    .join(' ');
}
