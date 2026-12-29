import { fitIcon, PRESETS, PRESET_NAMES, type PresetName } from '@letforge/kit';
import { useLetforge } from '@letforge/kit/react';
import { BellIcon, CheckCircleIcon, FolderIcon, HeartIcon, MusicIcon } from 'glyphlet/react/switchable';
import { PRESET_LABEL, SOUND_LABEL } from '../lib/labels';

const NOTE: Record<PresetName, string> = {
  minimal: '細い罫線と、短く丸い音',
  soft: '大きな丸みと、木や水の響き',
  brutal: '太い枠とドット絵、8 ビットの電子音',
  formal: '紺と罫線の、業務画面向け',
  classic: '明朝体と筆の線の、書類向け',
  cyber: 'ネオンの光と、直線だけの角張った線',
  wa: '和紙と切り絵に、琴や拍子木の音',
  showa: '看板の影付き文字と、黒電話や家電の音',
};

/** すべてのプリセットを、それぞれの見た目のまま並べた選択肢。 */
export function PresetCards() {
  const { preset, mode, setPreset, play } = useLetforge();
  return (
    <div className="preset-cards" role="group" aria-label="プリセット">
      {PRESET_NAMES.map((name) => {
        const { ui, icon, sound } = PRESETS[name];
        return (
          // letforge-ignore native-control: 配色の見本が入る大きな選択肢で、Button の高さに収まらない
          <button
            key={name}
            type="button"
            className="preset-card"
            data-theme={ui}
            data-mode={mode}
            aria-pressed={name === preset}
            onClick={() => {
              setPreset(name);
              play('snap');
            }}
          >
            <span className="preset-icons">
              {[FolderIcon, HeartIcon, BellIcon, CheckCircleIcon].map((Glyph, index) => (
                <Glyph key={index} size={fitIcon(icon.variant, 26)} {...icon} />
              ))}
            </span>
            <span className="preset-name">{PRESET_LABEL[name]}</span>
            <span className="preset-note">{NOTE[name]}</span>
            <span className="preset-sound">
              <MusicIcon size={fitIcon(icon.variant, 15)} {...icon} />
              {SOUND_LABEL[sound]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
