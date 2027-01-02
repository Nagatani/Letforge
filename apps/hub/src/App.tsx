import { Icon, IconButton, Select, useLetforge } from '@letforge/kit/react';
import { PRESET_NAMES, type PresetName } from '@letforge/kit';
import { MoonIcon, SunIcon, Volume2Icon, VolumeXIcon } from 'glyphlet/react/switchable';
import { useEffect, type ReactNode } from 'react';
import { PRESET_LABEL } from './lib/labels';
import { BrandProvider } from './lib/brand';
import { useRoute } from './lib/useRoute';
import { ApplicationPage } from './pages/ApplicationPage';
import { BuilderPage } from './pages/BuilderPage';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { TasksPage } from './pages/TasksPage';
import { ThemePage } from './pages/ThemePage';
import { SoundMeter } from './parts/SoundMeter';

const PAGES: Record<string, { label: string; page: ReactNode }> = {
  '': { label: '体験', page: <HomePage /> },
  tasks: { label: 'タスク', page: <TasksPage /> },
  application: { label: '稟議書', page: <ApplicationPage /> },
  settings: { label: '設定', page: <SettingsPage /> },
  theme: { label: 'テーマを作る', page: <ThemePage /> },
  builder: { label: 'コマンドビルダー', page: <BuilderPage /> },
};

export function App() {
  // `theme/<コード>` のように、後ろに続くものは画面の側で読む
  const route = useRoute().split('/')[0]!;
  const key = Object.hasOwn(PAGES, route) ? route : '';
  const { label, page } = PAGES[key]!;
  const { preset, mode, muted, setPreset, update, toggleMute, play } = useLetforge();

  useEffect(() => {
    document.title = key ? `${label} — Letforge` : 'Letforge';
    window.scrollTo(0, 0);
  }, [key, label]);

  return (
    <BrandProvider>
      <header className="header">
        <a className="brand" href="#/">
          Letforge
        </a>
        <nav className="nav" aria-label="ページ">
          {Object.entries(PAGES).map(([path, entry]) => (
            <a key={path} href={`#/${path}`} aria-current={path === key ? 'page' : undefined} onClick={() => play('softTap')}>
              {entry.label}
            </a>
          ))}
        </nav>
        <div className="controls">
          <div className="presets">
            <Select
              aria-label="プリセット"
              size="sm"
              sound="snap"
              value={preset}
              options={PRESET_NAMES.map((name) => ({ value: name, label: PRESET_LABEL[name] }))}
              onValueChange={(name) => setPreset(name as PresetName)}
            />
          </div>
          <IconButton
            label={mode === 'dark' ? 'ライトにする' : 'ダークにする'}
            icon={<Icon of={mode === 'dark' ? SunIcon : MoonIcon} />}
            sound={mode === 'dark' ? 'toggleOn' : 'toggleOff'}
            onClick={() => update({ mode: mode === 'dark' ? 'light' : 'dark' })}
          />
          <IconButton
            label={muted ? '音を鳴らす' : '音を消す'}
            icon={<Icon of={muted ? VolumeXIcon : Volume2Icon} />}
            sound="toggleOn"
            onClick={toggleMute}
          />
        </div>
      </header>
      <main className="main" key={key}>
        {page}
      </main>
      <footer className="footer">
        <a href="https://github.com/Nagatani/Letforge">GitHub</a>
        <a href="https://github.com/Nagatani/Letforge/blob/main/docs/README.md">ドキュメント</a>
        <a href="https://nagatani.github.io/Trellislet/">Trellislet（UI）</a>
        <a href="https://nagatani.github.io/Glyphlet/">Glyphlet（アイコン）</a>
        <a href="https://nagatani.github.io/Plucklet/">Plucklet（効果音）</a>
      </footer>
      <SoundMeter />
    </BrandProvider>
  );
}
