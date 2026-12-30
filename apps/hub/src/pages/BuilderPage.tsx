import { buildAddCommand } from '@letforge/cli/command';
import { Button, Checkbox, Icon, RadioGroup, Switch, Tabs, Tag, TextInput, useSound, useToast } from '@letforge/kit/react';
import type { SoundId } from '@letforge/kit';
import { CopyIcon, PlayIcon } from 'glyphlet/react/switchable';
import { Fragment, useState } from 'react';
import { catalog, version } from 'virtual:letforge-catalog';
import { glyph } from '../lib/glyphs';

type Format = Parameters<typeof buildAddCommand>[1]['format'];

const URL_BASE = 'https://nagatani.github.io/Letforge';
const RUNNERS = [
  { value: 'npx', label: 'npx', command: `npx ${URL_BASE}/letforge-${version}.tgz` },
  { value: 'pnpm', label: 'pnpm', command: `pnpm dlx ${URL_BASE}/letforge-${version}.tgz` },
  { value: 'local', label: 'このリポジトリ', command: 'pnpm letforge' },
];

const FORMATS: Array<{ value: Format; label: string; description: string }> = [
  { value: 'react-modules', label: 'React + CSS Modules', description: 'Vite などの React プロジェクト。迷ったらこれ' },
  { value: 'react-layer', label: 'React + @layer', description: '自分の CSS で上書きしやすい' },
  { value: 'wc', label: 'Web Components', description: 'React 以外のプロジェクト' },
];

const unique = (values: string[]) => [...new Set(values)];

export function BuilderPage() {
  const [selected, setSelected] = useState<string[]>(['button', 'modal', 'toast']);
  const [format, setFormat] = useState<Format>('react-modules');
  const [sound, setSound] = useState(true);
  const [icons, setIcons] = useState(true);
  const [extraIcons, setExtraIcons] = useState<string[]>([]);
  const [motion, setMotion] = useState(false);
  const [inspector, setInspector] = useState(false);
  const [animations, setAnimations] = useState<string[]>([]);
  const [templates, setTemplates] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [runner, setRunner] = useState('npx');
  const { play } = useSound();
  const { toast } = useToast();

  // ひな形は React 版だけ。形式を戻したときのために、選択は残しておく
  const screens = format === 'wc' ? [] : catalog.templates.filter(({ name }) => templates.includes(name));
  const required = screens.flatMap((item) => item.components);
  const chosen = catalog.components.filter(({ name }) => selected.includes(name) || required.includes(name));
  const sounds = sound ? unique(chosen.flatMap((item) => item.sounds)) : [];
  const related = icons ? unique(chosen.flatMap((item) => item.icons)) : [];
  const ready = chosen.length > 0 || extraIcons.length > 0 || animations.length > 0 || motion || inspector || screens.length > 0;
  const command = buildAddCommand(RUNNERS.find(({ value }) => value === runner)!.command, {
    components: chosen.filter(({ name }) => selected.includes(name)).map(({ name }) => name),
    format,
    sound,
    icons,
    extraIcons,
    animations,
    motion,
    inspector,
    templates: screens.map(({ name }) => name),
  });

  const word = query.trim().toLowerCase();
  const matches = word
    ? catalog.icons.filter(({ name, label }) => !extraIcons.includes(name) && (name.includes(word) || label.toLowerCase().includes(word))).slice(0, 12)
    : [];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      play('copy');
      toast({ id: 'copy', title: 'コマンドをコピーしました', variant: 'success', sound: false });
    } catch {
      toast({ id: 'copy', title: 'コピーできませんでした', description: 'コマンドを選択してコピーしてください。', variant: 'danger' });
    }
  };

  return (
    <>
      <h1 className="title">コマンドビルダー</h1>
      <p className="lead">必要なものを選び、できたコマンドを自分のプロジェクトのルートで実行します。</p>
      <div className="builder">
        <div className="stack-lg">
          <RadioGroup
            label="出力形式"
            variant="card"
            value={format}
            options={FORMATS}
            onValueChange={(value) => setFormat(value as Format)}
          />

          <fieldset className="group">
            <legend>部品</legend>
            <div className="row">
              <Button size="sm" variant="ghost" onClick={() => setSelected(catalog.components.map(({ name }) => name))}>
                すべて選ぶ
              </Button>
              <Button size="sm" variant="ghost" disabled={chosen.length === 0} onClick={() => setSelected([])}>
                選択を外す
              </Button>
            </div>
            <div className="picker">
              {catalog.components.map(({ name, label }) => (
                <Checkbox
                  key={name}
                  label={
                    <>
                      {label} <code>{name}</code>
                    </>
                  }
                  checked={selected.includes(name)}
                  onCheckedChange={(checked) => setSelected((prev) => (checked ? [...prev, name] : prev.filter((other) => other !== name)))}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>音とアイコン</legend>
            <Switch label="効果音を付ける" description="エンジンをコピーし、部品の操作に配線します" checked={sound} onCheckedChange={setSound} />
            <Switch label="関連するアイコンを付ける" description="使うアイコンだけをコピーし、部品に組み込みます" checked={icons} onCheckedChange={setIcons} />
            <TextInput type="search" label="アイコンを追加" placeholder="例：カレンダー、bell" value={query} onValueChange={setQuery} clearable />
            {word && (
              <div className="row" aria-label="アイコンの候補" role="group">
                {matches.map(({ name, label }) => (
                  <Button
                    key={name}
                    size="sm"
                    variant="outline"
                    sound="pickup"
                    leadingIcon={<Icon of={glyph(name)} />}
                    onClick={() => setExtraIcons((prev) => [...prev, name])}
                  >
                    {label}
                  </Button>
                ))}
                {matches.length === 0 && <p className="hint">一致するアイコンはありません</p>}
              </div>
            )}
            {extraIcons.length > 0 && (
              <div className="row">
                {extraIcons.map((name) => (
                  <Tag
                    key={name}
                    icon={<Icon of={glyph(name)} />}
                    removeLabel={`${name} を外す`}
                    onRemove={() => setExtraIcons((prev) => prev.filter((other) => other !== name))}
                  >
                    {name}
                  </Tag>
                ))}
              </div>
            )}
          </fieldset>

          <fieldset className="group">
            <legend>画面のひな形</legend>
            <p className="hint">
              {format === 'wc' ? (
                'React 版だけにあります。出力形式を React にすると選べます。'
              ) : (
                <>
                  使う部品も一緒に入ります（<a href="https://nagatani.github.io/Trellislet/#/templates/list">Trellislet で実物を試せます</a>）
                </>
              )}
            </p>
            <div className="picker">
              {catalog.templates.map(({ name, label }) => (
                <Checkbox
                  key={name}
                  disabled={format === 'wc'}
                  label={
                    <>
                      {label} <code>{name}</code>
                    </>
                  }
                  checked={templates.includes(name)}
                  onCheckedChange={(checked) => setTemplates((prev) => (checked ? [...prev, name] : prev.filter((other) => other !== name)))}
                />
              ))}
            </div>
          </fieldset>

          <fieldset className="group">
            <legend>開発用の道具</legend>
            <Switch
              label="画面の校正パネルを付ける"
              description="押せる範囲や文字のコントラストを、表示しながら確かめます。公開する画面には含まれません"
              checked={inspector}
              onCheckedChange={setInspector}
            />
          </fieldset>

          <fieldset className="group">
            <legend>動き</legend>
            <Switch
              label="動きのプリセットを付ける"
              description={`登場・退場・注目など ${catalog.motions.length} 種。緩急や長さを変えられます`}
              checked={motion}
              onCheckedChange={setMotion}
            />
            <p className="hint">
              動く絵を選ぶ（<a href="https://nagatani.github.io/Glyphlet/">Glyphlet のカタログ</a>で動きを確かめられます）
            </p>
            <div className="picker">
              {catalog.animations.map(({ name, label }) => (
                <Checkbox
                  key={name}
                  label={
                    <>
                      {label} <code>{name}</code>
                    </>
                  }
                  checked={animations.includes(name)}
                  onCheckedChange={(checked) => setAnimations((prev) => (checked ? [...prev, name] : prev.filter((other) => other !== name)))}
                />
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="result" aria-label="できあがったコマンド">
          <Tabs
            label="実行方法"
            variant="pill"
            size="sm"
            showPanel={false}
            value={runner}
            onValueChange={setRunner}
            items={RUNNERS.map(({ value, label }) => ({ value, label }))}
          />
          <pre className="command" tabIndex={0} aria-label="コマンド">
            <code>
              {ready
                ? command.split(' ').map((part, index) => (
                    <Fragment key={index}>
                      {index > 0 && ' '}
                      <span>{part}</span>
                    </Fragment>
                  ))
                : '部品・画面のひな形・アイコン・動きのどれかを選んでください'}
            </code>
          </pre>
          <Button fullWidth disabled={!ready} sound={false} leadingIcon={<Icon of={CopyIcon} />} onClick={copy}>
            コマンドをコピー
          </Button>
          {runner === 'local' && (
            <p className="hint">
              Letforge のフォルダで実行します。対象は <code>--cwd ../my-app</code> で指定してください。
            </p>
          )}
          <p className="hint">
            {runner !== 'local' && (
              <>
                <code>package.json</code> のあるフォルダで実行します。
              </>
            )}
            はじめに<a href="https://github.com/Nagatani/Letforge/blob/main/docs/cli.md">注意事項</a>を確かめてください。
          </p>
          <h2>コピーされるもの</h2>
          <dl className="summary">
            <dt>部品</dt>
            <dd>{chosen.length > 0 ? chosen.map(({ label }) => label).join('、') : 'なし'}</dd>
            <dt>操作音</dt>
            <dd>
              {sounds.length > 0 ? (
                <div className="row">
                  {sounds.map((name) => (
                    <Button key={name} size="sm" variant="ghost" sound={name as SoundId} leadingIcon={<Icon of={PlayIcon} />}>
                      {catalog.sounds.find((item) => item.name === name)?.label}
                    </Button>
                  ))}
                </div>
              ) : (
                'なし'
              )}
            </dd>
            <dt>アイコン</dt>
            <dd>
              {related.length + extraIcons.length > 0 ? (
                <div className="glyphs">
                  {unique([...related, ...extraIcons]).map((name) => (
                    <Icon key={name} of={glyph(name)} size={22} title={name} />
                  ))}
                </div>
              ) : (
                'なし'
              )}
            </dd>
            <dt>画面のひな形</dt>
            <dd>{screens.map(({ label }) => label).join('、') || 'なし'}</dd>
            <dt>開発用の道具</dt>
            <dd>{inspector ? '画面の校正パネル' : 'なし'}</dd>
            <dt>動き</dt>
            <dd>
              {[motion && 'プリセット一式', ...animations.map((name) => catalog.animations.find((item) => item.name === name)?.label)]
                .filter(Boolean)
                .join('、') || 'なし'}
            </dd>
          </dl>
        </aside>
      </div>
    </>
  );
}
