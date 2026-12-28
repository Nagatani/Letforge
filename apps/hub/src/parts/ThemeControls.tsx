import { ICON_VARIANTS, PRESETS, PRESET_NAMES, SOUND_THEMES, TEXT_SIZES, type ModeSetting, type SoundTheme, type TextSize, type UiTheme } from '@letforge/kit';
import { Button, Icon, Select, Slider, Switch, useLetforge } from '@letforge/kit/react';
import { UndoIcon } from 'glyphlet/react/switchable';
import { hasStroke, ICON_LABEL, PRESET_LABEL, SOUND_LABEL } from '../lib/labels';

const MODES: Array<{ value: ModeSetting; label: string }> = [
  { value: 'system', label: 'OS の設定に合わせる' },
  { value: 'light', label: 'ライト' },
  { value: 'dark', label: 'ダーク' },
];

const TEXT_SIZE_LABEL: Record<TextSize, string> = { sm: '小', md: '標準', lg: '大', xl: '特大' };

/** UI・アイコン・音を個別に上書きする操作。 */
export function ThemeControls() {
  const { settings, ui, icon, sound, muted, volume, textSize, preset, update, setPreset } = useLetforge();
  const base = PRESETS[preset];
  const changed = settings.ui !== undefined || settings.icon !== undefined || settings.sound !== undefined;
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
      <Slider
        label="音量"
        value={Math.round(volume * 100)}
        formatValue={(value) => `${value}%`}
        onValueChange={(value) => update({ volume: value / 100 })}
      />
      <Switch label="操作音を鳴らす" checked={!muted} onCheckedChange={(checked) => update({ muted: !checked })} />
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
    </div>
  );
}
