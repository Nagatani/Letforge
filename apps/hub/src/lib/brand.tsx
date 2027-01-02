import { brandCss, decodeBrand, type Brand } from '@letforge/cli/brand';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { tokensCss } from 'virtual:letforge-catalog';
import { useStored } from './useStored';

const isCode = (value: unknown): value is string => typeof value === 'string' && (value === '' || typeof decodeBrand(value) !== 'string');

const BrandContext = createContext<{ code: string; setCode: (code: string) => void }>({ code: '', setCode: () => {} });

/** 作ったテーマを、このサイト全体に当てる。CLI が書き出すものと同じ CSS を使う。 */
export function BrandProvider({ children }: { children: ReactNode }) {
  const [code, setCode] = useStored('letforge-brand', '', isCode);
  const value = useMemo(() => ({ code, setCode }), [code, setCode]);
  const css = useMemo(() => (code ? brandCss(tokensCss, decodeBrand(code) as Brand) : ''), [code]);
  return (
    <BrandContext value={value}>
      {css && <style>{css}</style>}
      {children}
    </BrandContext>
  );
}

export const useBrand = () => useContext(BrandContext);
