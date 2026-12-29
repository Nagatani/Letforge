import { motionPresets } from 'glyphlet/motion';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { motionSound } from '../src/core/motion-sound';
import { Motion, Presence, ToastProvider, useMotion, useToast, type ToastApi } from '../src/react';
import { $, cleanup, click, renderKit } from './helpers';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('動きに合わせた音', () => {
  it('くり返し以外のすべてのプリセットに、音が決まっている', () => {
    for (const [name, preset] of Object.entries(motionPresets)) {
      const sound = motionSound(name as keyof typeof motionPresets);
      if (preset.group === 'loop') expect(sound, name).toBeNull();
      else expect(sound, name).toBeTypeOf('string');
    }
    expect(motionSound({ ...motionPresets['fade-out'] })).toBe('vanish');
  });

  it('Motion は sound を付けたときだけ、遅らせた分だけ待って鳴る', () => {
    const { heard } = renderKit(<Motion preset="pop-in" />);
    expect(heard()).toEqual([]);
    const onStart = vi.fn();
    const next = renderKit(
      <Motion preset="drop-in" sound options={{ delay: 300, onStart }} />,
    );
    expect(next.heard()).toEqual([]);
    act(() => void vi.advanceTimersByTime(301));
    expect(next.heard()).toEqual(['dropIn']);
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('Presence は、登場と退場で違う音が鳴る', () => {
    const { heard, rerender } = renderKit(<Presence show={false} enter="slide-up" exit="pop-out" sound />);
    expect(heard()).toEqual([]);
    rerender(<Presence show enter="slide-up" exit="pop-out" sound />);
    expect(heard()).toEqual(['slideIn']);
    rerender(<Presence show={false} enter="slide-up" exit="pop-out" sound />);
    expect(heard()).toEqual(['popOut']);
  });

  it('useMotion では、呼ぶたびに音を選べる', () => {
    function Field() {
      const { ref, play } = useMotion<HTMLDivElement>();
      return (
        <div ref={ref}>
          <button id="same" onClick={() => play('shake', { sound: true })} />
          <button id="other" onClick={() => play('shake', { sound: 'error' })} />
          <button id="none" onClick={() => play('shake')} />
        </div>
      );
    }
    const { heard } = renderKit(<Field />);
    click($('#same'));
    expect(heard()).toEqual(['shake']);
    click($('#other'));
    expect(heard()).toEqual(['error']);
    click($('#none'));
    expect(heard()).toEqual([]);
  });

  it('通知は、利用者が閉じたときだけ動きに合う音が鳴る', () => {
    const ref = {} as { api: ToastApi };
    const Capture = () => {
      ref.api = useToast();
      return null;
    };
    const { heard } = renderKit(<ToastProvider><Capture /></ToastProvider>, { initial: { preset: 'soft' } });
    const show = (options = {}) => {
      act(() => void ref.api.toast({ title: '保存しました', duration: 1000, ...options }));
      heard();
    };
    const close = () => click($('[aria-label="通知を閉じる"]'));
    show();
    close();
    expect(heard()).toEqual(['popOut']);
    show({ sound: false });
    close();
    expect(heard()).toEqual([]);
    show();
    act(() => void vi.advanceTimersByTime(1000));
    expect(heard()).toEqual([]);
  });
});
