import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import type { SoundId, SoundPort, SoundTheme } from '../src/core';
import { LetforgeProvider, useLetforge, type LetforgeApi, type LetforgeProviderProps } from '../src/react';

let mounted: Root[] = [];

export function render(node: ReactNode) {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() => root.render(node));
  mounted.push(root);
  return { rerender: (next: ReactNode) => act(() => root.render(next)) };
}

export function cleanup() {
  for (const root of mounted) act(() => root.unmount());
  mounted = [];
  if (typeof document !== 'undefined') document.body.replaceChildren();
}

/** 鳴らした音を記録するだけのエンジン。 */
export function fakeEngine() {
  const played: SoundId[] = [];
  const state: { theme?: SoundTheme; volume?: number; muted?: boolean } = {};
  const engine: SoundPort = {
    play: (sound) => played.push(sound) > 0,
    setTheme: (theme) => void (state.theme = theme),
    setVolume: (volume) => void (state.volume = volume),
    setMuted: (muted) => void (state.muted = muted),
  };
  /** 鳴った音を返し、記録を空にする。 */
  const heard = () => {
    act(() => void vi.advanceTimersByTime(0));
    return played.splice(0);
  };
  return { engine, state, heard };
}

/** Provider で囲んで描画し、鳴った音とテーマの操作を返す。 */
export function renderKit(node: ReactNode, options: Partial<LetforgeProviderProps> = {}) {
  const fake = fakeEngine();
  const ref = {} as { api: LetforgeApi };
  const Capture = () => {
    ref.api = useLetforge();
    return null;
  };
  const wrap = (children: ReactNode) => (
    <LetforgeProvider engine={fake.engine} {...options}>
      <Capture />
      {children}
    </LetforgeProvider>
  );
  const { rerender } = render(wrap(node));
  return { ...fake, ref, rerender: (next: ReactNode) => rerender(wrap(next)) };
}

export function $<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} が見つかりません`);
  return found;
}

export function byText(selector: string, text: string): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim() === text);
  if (!found) throw new Error(`「${text}」の ${selector} が見つかりません`);
  return found;
}

export const click = (el: HTMLElement) => act(() => el.click());
