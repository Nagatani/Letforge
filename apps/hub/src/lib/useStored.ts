import { useEffect, useState } from 'react';

/** localStorage に保存される状態。壊れた値や、保存できない環境では初期値を使う。 */
export function useStored<T>(key: string, initial: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
      return isValid(saved) ? saved : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // 保存できなくても、その場の操作は続ける
    }
  }, [key, value]);
  return [value, setValue] as const;
}
