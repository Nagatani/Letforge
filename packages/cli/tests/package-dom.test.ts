// @vitest-environment jsdom
/** 公開する tarball の中身が、ブラウザに見立てた環境で動くことを確かめる。 */
import { join } from 'node:path';
import { afterEach, beforeEach, expect, inject, it, vi } from 'vitest';
import type * as Elements from '../../kit/src/elements/index.ts';

const load = (): Promise<typeof Elements> => import(/* @vite-ignore */ join(inject('packed'), 'dist/elements.js'));

beforeEach(() => {
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as never);
});
afterEach(() => document.body.replaceChildren());

it('効果音は engine を渡したときだけ鳴り、音のテーマの設定は、渡さなくても失われない', async () => {
  const { createController, sanitizeSettings } = await load();
  const play = vi.fn(() => true);
  createController().play('success');
  await new Promise((done) => setTimeout(done, 5));
  createController({ engine: { play, setTheme() {}, setVolume() {}, setMuted() {} } }).play('success');
  await vi.waitFor(() => expect(play).toHaveBeenCalledExactlyOnceWith('success'));
  expect(sanitizeSettings({ sound: 'dream' })).toEqual({ sound: 'dream' });
});

it('<lf-icon> は線画で描き始め、選ばれた描き方を読み込んだら描き直す', async () => {
  const { startLetforge } = await load();
  document.body.innerHTML = '<lf-icon name="trash"></lf-icon><lf-icon name="nothing"></lf-icon>';
  const letforge = startLetforge({ initial: { preset: 'brutal' } });
  const [icon, unknown] = document.querySelectorAll('lf-icon');
  expect(icon!.shadowRoot!.innerHTML).toContain('stroke="currentColor"');
  await vi.waitFor(() => expect(icon!.shadowRoot!.innerHTML).toContain('shape-rendering="crispEdges"'));
  expect(unknown!.shadowRoot!.querySelector('svg')).toBeNull();
  letforge.setPreset('minimal');
  expect(icon!.shadowRoot!.innerHTML).toContain('stroke="currentColor"');
  letforge.stop();
});
