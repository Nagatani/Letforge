import { brandSettings, brandTokens, decodeBrand, encodeBrand, FONT_NAMES, RADIUS_NAMES, type Brand, type Font, type Radius } from '@letforge/cli/brand';
import { releaseUrl } from '@letforge/cli/command';
import { ICON_VARIANTS, PRESET_NAMES, SOUND_THEMES, type IconVariant, type PresetName, type SoundTheme } from '@letforge/kit';
import { Alert, Badge, Button, Card, Checkbox, Heading, Icon, Link, ProgressBar, Select, Text, TextInput, useLetforge, useSound, useToast } from '@letforge/kit/react';
import { CopyIcon } from 'glyphlet/react/switchable';
import { useEffect, useEffectEvent, useState } from 'react';
import { tokensCss, version } from 'virtual:letforge-catalog';
import { useBrand } from '../lib/brand';
import { ICON_LABEL, PRESET_LABEL, SOUND_LABEL } from '../lib/labels';
import { useRoute } from '../lib/useRoute';

const RADIUS_LABEL: Record<Radius, string> = { square: '四角', small: '小さい', medium: '中くらい', large: '大きい' };
const FONT_LABEL: Record<Font, string> = { sans: 'ゴシック', round: '丸ゴシック', serif: '明朝' };
const MODE_LABEL = { light: '明るい表示', dark: '暗い表示' };
const START: Brand = { base: 'minimal', color: '#2f6fde' };
const KEEP = { value: '', label: '元のまま' };

const read = (code: string): Brand | undefined => {
  const brand = decodeBrand(code);
  return typeof brand === 'string' ? undefined : brand;
};
/** 選ばなかった項目は、キーごと除く。 */
const compact = (brand: Record<string, unknown>) => Object.fromEntries(Object.entries(brand).filter(([, value]) => value)) as unknown as Brand;

export function ThemePage() {
  const { code: saved, setCode } = useBrand();
  const shared = read(useRoute().split('/')[1] ?? '');
  const [brand, setBrand] = useState<Brand>(shared ?? read(saved) ?? START);
  const [text, setText] = useState(brand.color ?? '');
  const { update } = useLetforge();
  const { play } = useSound();
  const { toast } = useToast();
  const code = encodeBrand(brand);

  // 画面全体を、作っているテーマにする
  const apply = useEffectEvent(() => {
    setCode(code);
    update({ ui: undefined, motion: undefined, icon: undefined, sound: undefined, ...brandSettings(brand) });
  });
  useEffect(() => apply(), [code]);

  const change = (patch: Record<string, unknown>) => setBrand((prev) => compact({ ...prev, ...patch }));
  const changeColor = (value: string) => {
    setText(value);
    const hex = /^#?([\da-f]{6})$/i.exec(value.trim())?.[1];
    if (hex) change({ color: `#${hex.toLowerCase()}` });
    else if (!value.trim()) change({ color: undefined });
  };
  const copy = async (value: string, title: string) => {
    try {
      await navigator.clipboard.writeText(value);
      play('copy');
      toast({ id: 'copy', title, variant: 'success', sound: false });
    } catch {
      toast({ id: 'copy', title: 'コピーできませんでした', description: '文字を選択してコピーしてください。', variant: 'danger' });
    }
  };

  const invalid = text.trim() !== '' && !/^#?[\da-f]{6}$/i.test(text.trim());
  const command = `npx ${releaseUrl(version)} init --theme ${code}`;
  const { colors } = brandTokens(tokensCss, brand);

  return (
    <>
      <h1 className="title">テーマを作る</h1>
      <p className="lead">ブランドの色を 1 つ選ぶと、ボタンや文字の色を、読みやすい組み合わせにそろえます。この画面全体も、選んだテーマに変わります。</p>
      <div className="builder">
        <div className="stack-lg">
          <Card title="元にするもの">
            <div className="form-grid">
              <Select label="元のテーマ" value={brand.base} options={PRESET_NAMES.map((name) => ({ value: name, label: PRESET_LABEL[name] }))} onValueChange={(value) => change({ base: value as PresetName })} />
              <div className="brand-color">
                <TextInput label="ブランドの色" placeholder="#2f6fde" value={text} onValueChange={changeColor} {...(invalid && { error: '#2f6fde のように、6 桁の 16 進数で入力してください' })} />
                {/* letforge-ignore native-control: 色を選ぶ画面は、ブラウザのものを使う */}
                <input type="color" aria-label="色を画面から選ぶ" value={brand.color ?? '#808080'} onChange={(event) => changeColor(event.target.value)} />
              </div>
              <Select label="角丸" value={brand.radius ?? ''} options={[KEEP, ...RADIUS_NAMES.map((name) => ({ value: name, label: RADIUS_LABEL[name] }))]} onValueChange={(value) => change({ radius: value })} />
              <Select label="書体" value={brand.font ?? ''} options={[KEEP, ...FONT_NAMES.map((name) => ({ value: name, label: FONT_LABEL[name] }))]} onValueChange={(value) => change({ font: value })} />
              <Select label="アイコン" value={brand.icon ?? ''} options={[KEEP, ...ICON_VARIANTS.map((name) => ({ value: name, label: ICON_LABEL[name] }))]} onValueChange={(value) => change({ icon: value as IconVariant })} />
              <Select label="効果音" value={brand.sound ?? ''} options={[KEEP, ...SOUND_THEMES.map((name) => ({ value: name, label: SOUND_LABEL[name] }))]} onValueChange={(value) => change({ sound: value as SoundTheme })} />
            </div>
          </Card>

          {(['light', 'dark'] as const).map((mode) => {
            const accent = colors.find((item) => item.mode === mode)?.accent['--tl-accent'];
            return (
              <section key={mode} className="stack" aria-label={MODE_LABEL[mode]}>
                <h2>{MODE_LABEL[mode]}</h2>
                {accent && (
                  <p className="hint brand-note">
                    <span className="swatch" style={{ background: accent }} />
                    {accent === brand.color ? `選んだ色をそのまま使っています（${accent}）` : `背景と見分けられるように、${brand.color} を ${accent} に変えています`}
                  </p>
                )}
                <div className="brand-preview" data-theme={brand.base} data-mode={mode}>
                  <Preview />
                </div>
              </section>
            );
          })}
        </div>

        <aside className="result" aria-label="作ったテーマ">
          <h2>使い方</h2>
          <p className="hint">プロジェクトのフォルダで実行します。あとで更新しても、このテーマは残ります。</p>
          <pre className="command" tabIndex={0} aria-label="コマンド">
            <code>{command}</code>
          </pre>
          <Button fullWidth sound={false} leadingIcon={<Icon of={CopyIcon} />} onClick={() => copy(command, 'コマンドをコピーしました')}>
            コマンドをコピー
          </Button>
          <Button fullWidth variant="outline" sound={false} onClick={() => copy(`${location.href.split('#')[0]}#/theme/${code}`, 'この画面の URL をコピーしました')}>
            このテーマの URL をコピー
          </Button>
          <dl className="summary">
            <dt>コード</dt>
            <dd>
              <code>{code}</code>
            </dd>
          </dl>
          <p className="hint">
            <a href="#/tasks">タスク</a>や<a href="#/application">稟議書</a>の画面でも、見え方を確かめられます。
          </p>
          <Button
            variant="ghost"
            fullWidth
            onClick={() => {
              setBrand({ base: brand.base });
              setText('');
            }}
          >
            {PRESET_LABEL[brand.base]} に戻す
          </Button>
        </aside>
      </div>
    </>
  );
}

function Preview() {
  return (
    <>
      <div className="row">
        <Heading level={3} size="lg">
          お申し込み内容
        </Heading>
        <Badge variant="accent">受付中</Badge>
      </div>
      <Text>
        内容を確かめて、送ってください。くわしくは<Link href="#/theme">ご利用の手引き</Link>をご覧ください。
      </Text>
      <ProgressBar label="入力の進み具合" value={60} />
      <Checkbox label="利用規約を読みました" defaultChecked />
      <Alert title="受付は 3 月 31 日までです" />
      <div className="row">
        <Button>申し込む</Button>
        <Button variant="secondary">保存する</Button>
        <Button variant="outline">戻る</Button>
      </div>
    </>
  );
}
