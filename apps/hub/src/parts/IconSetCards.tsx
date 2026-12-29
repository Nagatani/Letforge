import { fitIcon, ICON_VARIANTS, VARIANT_STROKE } from '@letforge/kit';
import { useLetforge } from '@letforge/kit/react';
import { BellIcon, CalendarIcon, FileIcon, HeartIcon, SearchIcon, SettingsIcon, TrashIcon } from 'glyphlet/react/switchable';
import { ICON_LABEL } from '../lib/labels';

const SAMPLES = [BellIcon, CalendarIcon, FileIcon, HeartIcon, SearchIcon, SettingsIcon, TrashIcon];

/** すべての描き方を並べた選択肢。部品の中の矢印やチェックも一緒に変わる。 */
export function IconSetCards() {
  const { icon, update, play } = useLetforge();
  return (
    <div className="icon-cards" role="group" aria-label="アイコンの描き方">
      {ICON_VARIANTS.map((variant) => (
        // letforge-ignore native-control: 絵の見本が入る大きな選択肢で、Button の高さに収まらない
        <button
          key={variant}
          type="button"
          className="icon-card"
          aria-pressed={variant === icon.variant}
          onClick={() => {
            update({ icon: { variant } });
            play('snap');
          }}
        >
          <span className="icon-samples">
            {SAMPLES.map((Glyph, index) => (
              <Glyph
                key={index}
                size={fitIcon(variant, 24)}
                variant={variant}
                strokeWidth={VARIANT_STROKE[variant] ?? icon.strokeWidth}
              />
            ))}
          </span>
          {ICON_LABEL[variant]}
        </button>
      ))}
    </div>
  );
}
