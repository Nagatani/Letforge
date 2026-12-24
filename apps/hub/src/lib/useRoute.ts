import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

/** `#/tasks` → `tasks`。静的ホスティングでも動くように、ハッシュで画面を切り替える。 */
export const useRoute = (): string => useSyncExternalStore(subscribe, () => location.hash.replace(/^#\/?/, ''));
