import { PRESETS, PRESET_NAMES, type PresetName } from '@letforge/kit';
import { useLetforge } from '@letforge/kit/react';
import { BellIcon, CheckCircleIcon, FolderIcon, HeartIcon, MusicIcon } from 'glyphlet/react';
import { PRESET_LABEL, SOUND_LABEL } from '../lib/labels';

const NOTE: Record<PresetName, string> = {
  minimal: '細い罫線と、短く丸い音',
  soft: '大きな丸みと、木や水の響き',
  brutal: '太い枠と、8 ビットの電子音',
};

/** 3 つのプリセットを、それぞれの見た目のまま並べた選択肢。 */
export function PresetCards() {
  const { preset, mode, setPreset, play } = useLetforge();
  return (
    <div className="preset-cards" role="group" aria-label="プリセット">
      {PRESET_NAMES.map((name) => {
        const { ui, icon, sound } = PRESETS[name];
        return (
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
                <Glyph key={index} size={26} {...icon} />
              ))}
            </span>
            <span className="preset-name">{PRESET_LABEL[name]}</span>
            <span className="preset-note">{NOTE[name]}</span>
            <span className="preset-sound">
              <MusicIcon size="1.1em" {...icon} />
              {SOUND_LABEL[sound]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
