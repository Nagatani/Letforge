/** CLI の版。package.json と同じであることを、テストで確かめる。 */
export const VERSION = '0.22.0';

const parts = (version: string) => version.split('.').map(Number);

export const isVersion = (value: unknown): value is string => typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value);

/** `version` が、動いている CLI より新しいか。 */
export function isNewer(version: string, base = VERSION): boolean {
  const [a, b] = [parts(version), parts(base)];
  const index = a.findIndex((value, i) => value !== b[i]);
  return index >= 0 && a[index]! > b[index]!;
}
