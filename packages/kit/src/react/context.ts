import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { createController, type Controller, type LetforgeSettings, type LetforgeTheme, type Snapshot } from '../core/controller';

/** Provider の外でも、既定のテーマで動くようにする。 */
export const ControllerContext = createContext<Controller>(createController());

export const useController = (): Controller => useContext(ControllerContext);

export function useLetforgeSnapshot(): Snapshot {
  const controller = useController();
  return useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getInitialSnapshot);
}

export interface LetforgeApi
  extends LetforgeTheme,
    Pick<Controller, 'setPreset' | 'update' | 'toggleMute' | 'play'> {
  /** 利用者が選んだ設定。上書きの有無や `mode: 'system'` を見分けるときに使う。 */
  settings: Readonly<LetforgeSettings>;
}

/** 現在のテーマと、切り替えの操作。 */
export function useLetforge(): LetforgeApi {
  const { setPreset, update, toggleMute, play } = useController();
  const { settings, theme } = useLetforgeSnapshot();
  return useMemo(
    () => ({ ...theme, settings, setPreset, update, toggleMute, play }),
    [theme, settings, setPreset, update, toggleMute, play],
  );
}

/** 音だけを扱う。テーマが変わっても再描画しない。 */
export function useSound(): Pick<Controller, 'play' | 'emit'> {
  return useController();
}
