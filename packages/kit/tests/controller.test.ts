import { describe, expect, it, vi } from 'vitest';
import { createController, fitIcon, PRESETS, sanitizeSettings } from '../src/core';
import { fakeEngine } from './helpers';

const root = document.documentElement;

describe('テーマの連動', () => {
  it('プリセットひとつで、UI・アイコン・音がそろって変わる', () => {
    const { engine, state } = fakeEngine();
    const controller = createController({ engine, initial: { mode: 'light' } });
    const disconnect = controller.connect();
    for (const [name, preset] of Object.entries(PRESETS)) {
      controller.setPreset(name as keyof typeof PRESETS);
      expect(root.dataset).toMatchObject({ theme: preset.ui, mode: 'light' });
      expect(controller.getSnapshot().theme.icon).toEqual(preset.icon);
      expect(state.theme).toBe(preset.sound);
    }
    disconnect();
  });

  it('ドット絵は 16px の倍数にそろえ、筆の線は少し大きくする', () => {
    expect([12, 20, 24, 40].map((size) => fitIcon('retro', size))).toEqual([16, 16, 32, 48]);
    expect(fitIcon('retro', '1em')).toBe('max(16px, round(1em, 16px))');
    expect(fitIcon('organic', 20)).toBe(24);
    expect(fitIcon('modern', '1em')).toBe('1em');
  });

  it('描き方だけを変えると、そのセットの標準の線幅になる', () => {
    const controller = createController({ engine: null, initial: { preset: 'brutal' } });
    controller.update({ icon: { variant: 'modern' } });
    expect(controller.getSnapshot().theme.icon).toEqual({ variant: 'modern', strokeWidth: 1.5 });
    controller.update({ icon: { variant: 'modern', strokeWidth: 2 } });
    expect(controller.getSnapshot().theme.icon.strokeWidth).toBe(2);
    expect(sanitizeSettings({ icon: { variant: 'retro' }, ui: 'formal' })).toEqual({ ui: 'formal', icon: { variant: 'retro' } });
  });

  it('文字の大きさは属性に反映し、プリセットを変えても残る', () => {
    const controller = createController({ engine: null });
    const disconnect = controller.connect();
    expect(root.dataset.textSize).toBe('md');
    controller.update({ textSize: 'lg' });
    controller.setPreset('wa');
    expect(root.dataset.textSize).toBe('lg');
    expect(sanitizeSettings({ textSize: 'xl' })).toEqual({ textSize: 'xl' });
    expect(sanitizeSettings({ textSize: 'huge' })).toEqual({});
    disconnect();
  });

  it('押せる範囲は、指定したときだけ属性を変え、プリセットを変えても残る', () => {
    const root = document.createElement('div');
    root.dataset.density = 'auto';
    const controller = createController({ engine: null });
    const disconnect = controller.connect(root);
    expect(root.dataset.density).toBe('auto');
    controller.update({ density: 'touch' });
    controller.setPreset('soft');
    expect(root.dataset.density).toBe('touch');
    controller.update({ contrast: 'more' });
    expect(root.dataset.contrast).toBe('more');
    expect(sanitizeSettings({ contrast: 'more' })).toEqual({ contrast: 'more' });
    expect(sanitizeSettings({ contrast: 'max' })).toEqual({});
    expect(sanitizeSettings({ density: 'auto' })).toEqual({ density: 'auto' });
    expect(sanitizeSettings({ density: 'tiny' })).toEqual({});
    disconnect();
  });

  it('個別の上書きは update で残り、setPreset で消える', () => {
    const { engine, state } = fakeEngine();
    const controller = createController({ engine });
    controller.connect();
    controller.update({ sound: 'cyberpunk', icon: { strokeWidth: 3 } });
    controller.update({ preset: 'soft' });
    expect(controller.getSnapshot().theme).toMatchObject({
      ui: 'soft',
      sound: 'cyberpunk',
      icon: { variant: 'duotone', strokeWidth: 3 },
    });
    controller.setPreset('brutal');
    expect(controller.getSnapshot().theme).toMatchObject({ ui: 'brutal', ...{ icon: PRESETS.brutal.icon } });
    expect(state.theme).toBe('retro');
  });

  it('動きは UI に合わせ、個別に選べて、出入りの音も動きに合わせる', async () => {
    const { engine, heard } = fakeEngine();
    vi.useFakeTimers();
    const controller = createController({ engine, soundMap: { 'modal.close': 'drop' } });
    const disconnect = controller.connect();
    const sounds = () => {
      controller.emit('modal.open');
      const first = heard();
      controller.emit('modal.close');
      return [...first, ...heard()];
    };
    expect(root.dataset.motion).toBe('minimal');
    expect(sounds()).toEqual(['popupOpen', 'drop']); // soundMap がいちばん強い
    controller.update({ ui: 'soft' });
    expect(root.dataset.motion).toBe('soft');
    expect(sounds()).toEqual(['popIn', 'drop']);
    controller.update({ motion: 'none' });
    expect(root.dataset).toMatchObject({ theme: 'soft', motion: 'none' });
    expect(sounds()).toEqual(['popupOpen', 'drop']);
    controller.setPreset('wa');
    expect(root.dataset.motion).toBe('wa');
    expect(sanitizeSettings({ motion: 'none' })).toEqual({ motion: 'none' });
    expect(sanitizeSettings({ motion: 'bouncy' })).toEqual({});
    disconnect();
    vi.useRealTimers();
  });

  it('mode: system は OS の設定に追従する', () => {
    let matches = true;
    let notify = () => {};
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return matches;
      },
      addEventListener: (_: string, listener: () => void) => (notify = listener),
      removeEventListener: () => {},
    }));
    const controller = createController({ engine: null });
    controller.connect();
    expect(root.dataset.mode).toBe('dark');
    matches = false;
    notify();
    expect(root.dataset.mode).toBe('light');
    vi.unstubAllGlobals();
  });
});

describe('保存', () => {
  it('設定を保存し、次に接続したときに読み込む', () => {
    const options = { engine: null, storageKey: 'lf' };
    const first = createController(options);
    first.connect();
    first.update({ preset: 'brutal', muted: true, volume: 0.3 });
    const second = createController(options);
    expect(second.getSnapshot().theme.preset).toBe('minimal'); // 接続するまでは初期値（SSR と一致させる）
    second.connect();
    expect(second.getSnapshot().theme).toMatchObject({ preset: 'brutal', muted: true, volume: 0.3 });
  });

  it('利用者が消した上書きは、再読み込みしても初期値から復活しない', () => {
    const options = { engine: null, storageKey: 'lf', initial: { ui: 'brutal' } as const };
    const first = createController(options);
    first.connect();
    expect(first.getSnapshot().theme.ui).toBe('brutal');
    first.setPreset('soft');
    const second = createController(options);
    second.connect();
    expect(second.getSnapshot().theme.ui).toBe('soft');
  });

  it('壊れた値や未知の値は捨てる', () => {
    localStorage.setItem('lf', '{broken');
    const controller = createController({ engine: null, storageKey: 'lf' });
    expect(() => controller.connect()).not.toThrow();
    expect(
      sanitizeSettings({
        preset: 'constructor',
        mode: 'neon',
        ui: 'soft',
        sound: 'x',
        volume: 9,
        muted: 'yes',
        icon: { variant: 'duotone', strokeWidth: Number.NaN },
      }),
    ).toEqual({ ui: 'soft', icon: { variant: 'duotone' } });
  });
});

describe('音の絞り込み', () => {
  const setup = (options = {}) => {
    const fake = fakeEngine();
    return { ...fake, controller: createController({ engine: fake.engine, ...options }) };
  };

  it('同時に起きた音は、もっとも強い 1 つだけを鳴らす', () => {
    const { controller, heard } = setup();
    controller.emit('press.danger');
    controller.emit('toast.success');
    controller.emit('modal.close');
    expect(heard()).toEqual(['success']);
    controller.emit('press.primary', 'copy'); // 部品に指定した音は、付随する開閉の音に勝つ
    controller.emit('modal.close');
    expect(heard()).toEqual(['copy']);
    controller.play('undo');
    controller.emit('toast.danger');
    expect(heard()).toEqual(['undo']);
  });

  it('別々の操作の音は、それぞれ鳴る', () => {
    const { controller, heard } = setup();
    controller.emit('press.primary');
    expect(heard()).toEqual(['buttonPrimary']);
    controller.emit('toggle.on');
    expect(heard()).toEqual(['toggleOn']);
  });

  it('soundMap・個別指定・ミュートに従う', () => {
    const { controller, heard } = setup({ soundMap: { 'press.primary': 'mechKey', 'tab.change': null } });
    controller.emit('press.primary');
    expect(heard()).toEqual(['mechKey']);
    controller.emit('tab.change');
    controller.emit('press.primary', false);
    expect(heard()).toEqual([]);
    controller.emit('tab.change', 'snap');
    expect(heard()).toEqual(['snap']);
    controller.toggleMute();
    controller.play('success');
    expect(heard()).toEqual([]);
  });
});
