import { CONTRASTS, DENSITIES, ICON_VARIANTS, MOTION_THEMES, PRESETS, PRESET_NAMES, SOUND_THEMES, TEXT_SIZES, type Contrast, type Density, type ModeSetting, type MotionTheme, type SoundTheme, type TextSize, type UiTheme } from '@letforge/kit';
import { Button, Icon, Modal, Select, Slider, Switch, useLetforge } from '@letforge/kit/react';
import { PlayIcon, UndoIcon } from 'glyphlet/react/switchable';
import { useState } from 'react';
import { hasStroke, ICON_LABEL, PRESET_LABEL, SOUND_LABEL } from '../lib/labels';

const MODES: Array<{ value: ModeSetting; label: string }> = [
  { value: 'system', label: 'OS の設定に合わせる' },
  { value: 'light', label: 'ライト' },
  { value: 'dark', label: 'ダーク' },
];

const TEXT_SIZE_LABEL: Record<TextSize, string> = { sm: '小', md: '標準', lg: '大', xl: '特大' };
const DENSITY_LABEL: Record<Density, string> = { normal: '通常', touch: 'タッチ向け（48px 以上）', auto: '端末に合わせる' };
const CONTRAST_LABEL: Record<Contrast, string> = { normal: '通常', more: '高くする', auto: 'OS の設定に合わせる' };

/** UI・アイコン・音・動きを個別に上書きする操作。 */
export function ThemeControls() {
  const { settings, ui, icon, sound, motion, muted, volume, textSize, preset, update, setPreset } = useLetforge();
  const [trying, setTrying] = useState(false);
  const base = PRESETS[preset];
  const changed = [settings.ui, settings.icon, settings.sound, settings.motion].some((value) => value !== undefined);
  return (
    <div className="form-grid">
      <Select
        label="UI"
        value={ui}
        options={PRESET_NAMES.map((name) => ({ value: name, label: PRESET_LABEL[name] }))}
        onValueChange={(value) => update({ ui: value as UiTheme })}
      />
      <Select
        label="明るさ"
        value={settings.mode}
        options={MODES}
        onValueChange={(value) => update({ mode: value as ModeSetting })}
      />
      <Select
        label="文字の大きさ"
        value={textSize}
        options={TEXT_SIZES.map((name) => ({ value: name, label: TEXT_SIZE_LABEL[name] }))}
        onValueChange={(value) => update({ textSize: value as TextSize })}
      />
      <Select
        label="押せる範囲"
        value={settings.density ?? 'normal'}
        options={DENSITIES.map((name) => ({ value: name, label: DENSITY_LABEL[name] }))}
        onValueChange={(value) => update({ density: value as Density })}
      />
      <Select
        label="コントラスト"
        value={settings.contrast ?? 'normal'}
        options={CONTRASTS.map((name) => ({ value: name, label: CONTRAST_LABEL[name] }))}
        onValueChange={(value) => update({ contrast: value as Contrast })}
      />
      <Select
        label="アイコン"
        value={icon.variant}
        options={ICON_VARIANTS.map((name) => ({ value: name, label: ICON_LABEL[name] }))}
        onValueChange={(value) => update({ icon: { variant: value as typeof icon.variant } })}
      />
      <Slider
        label="アイコンの線幅（Glyphlet）"
        min={1}
        max={3}
        step={0.25}
        disabled={!hasStroke(icon.variant)}
        value={icon.strokeWidth}
        onValueChange={(strokeWidth) => update({ icon: { ...settings.icon, strokeWidth } })}
      />
      <Select
        label="効果音"
        value={sound}
        options={SOUND_THEMES.map((name) => ({ value: name, label: SOUND_LABEL[name] }))}
        onValueChange={(value) => update({ sound: value as SoundTheme })}
      />
      <Select
        label="出入りの動き"
        value={motion}
        options={MOTION_THEMES.map((name) => ({ value: name, label: name === 'none' ? '動かさない' : PRESET_LABEL[name] }))}
        onValueChange={(value) => update({ motion: value as MotionTheme })}
      />
      <Slider
        label="音量"
        value={Math.round(volume * 100)}
        formatValue={(value) => `${value}%`}
        onValueChange={(value) => update({ volume: value / 100 })}
      />
      <Switch label="操作音を鳴らす" checked={!muted} onCheckedChange={(checked) => update({ muted: !checked })} />
      <Button variant="outline" leadingIcon={<Icon of={PlayIcon} />} onClick={() => setTrying(true)}>
        動きと音を試す
      </Button>
      <Button
        variant="outline"
        sound="undo"
        disabled={!changed}
        leadingIcon={<Icon of={UndoIcon} />}
        onClick={() => setPreset(preset)}
      >
        {PRESET_LABEL[preset]} の組み合わせに戻す
      </Button>
      <p className="hint form-wide">
        {PRESET_LABEL[preset]} の既定：{PRESET_LABEL[base.ui]}、{ICON_LABEL[base.icon.variant]}{hasStroke(base.icon.variant) ? `（線幅 ${base.icon.strokeWidth}）` : ''}、{SOUND_LABEL[base.sound]}
      </p>
      <Modal
        open={trying}
        onClose={() => setTrying(false)}
        title="動きと音"
        description="開くときと閉じるときの動きと音は、選んだテーマに合わせて変わります。"
        footer={<Button onClick={() => setTrying(false)}>閉じる</Button>}
      />
    </div>
  );
}
