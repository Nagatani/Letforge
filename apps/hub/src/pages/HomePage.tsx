import { PRESET_NAMES } from '@letforge/kit';
import {
  Accordion,
  Alert,
  Button,
  Card,
  Checkbox,
  DataTable,
  Drawer,
  Heading,
  Icon,
  IconLabel,
  Modal,
  Pagination,
  Prose,
  Slider,
  Switch,
  Tabs,
  Tag,
  TextInput,
  useSound,
  useToast,
  type DataTableColumn,
} from '@letforge/kit/react';
import { CATEGORIES, SOUND_IDS, SOUNDS, type SoundId } from 'plucklet';
import { CopyIcon, MenuIcon, PlayIcon, PlusIcon, TrashIcon } from 'glyphlet/react/switchable';
import { useState } from 'react';
import { IconSetCards } from '../parts/IconSetCards';
import { PresetCards } from '../parts/PresetCards';
import { ThemeControls } from '../parts/ThemeControls';
import { TokenDownload } from '../parts/TokenDownload';

interface SoundRow {
  id: SoundId;
  label: string;
  category: string;
}

const soundRows: SoundRow[] = SOUND_IDS.map((id) => ({
  id,
  label: SOUNDS[id].label,
  category: CATEGORIES.find((category) => category.id === SOUNDS[id].category)!.label,
}));

export function HomePage() {
  return (
    <>
      <h1 className="title">見た目、アイコン、操作音を、まとめて切り替える</h1>
      <p className="lead">下の {PRESET_NAMES.length} つから選ぶと、この画面全体が変わります。選んだら、部品を触って音も確かめてください。</p>
      <PresetCards />
      <section className="section" aria-labelledby="try">
        <h2 id="try">触ってみる</h2>
        <div className="board">
          <ButtonsCard />
          <TogglesCard />
          <LayersCard />
          <ToastCard />
          <NavigationCard />
          <InputsCard />
          <TypographyCard />
        </div>
      </section>
      <section className="section" aria-labelledby="icons">
        <h2 id="icons">アイコンだけを切り替える</h2>
        <p className="hint">部品の中の矢印やチェックも、選んだ描き方に変わります。Modern から Showa までは、効果音に合わせて描いたものです。</p>
        <IconSetCards />
      </section>
      <section className="section" aria-labelledby="mix">
        <h2 id="mix">組み合わせを変える</h2>
        <p className="hint">プリセットを土台に、UI・アイコン・音・動きを個別に上書きできます。</p>
        <Card>
          <ThemeControls />
          <TokenDownload />
        </Card>
      </section>
      <section className="section" aria-labelledby="sounds">
        <h2 id="sounds">効果音をすべて聴く</h2>
        <SoundTable />
      </section>
    </>
  );
}

function ButtonsCard() {
  return (
    <Card title="ボタン" description="役割の強さで音が変わります">
      <div className="row">
        <Button leadingIcon={<Icon of={PlusIcon} />}>作成する</Button>
        <Button variant="outline">詳しく見る</Button>
        <Button variant="ghost">あとで</Button>
        <Button variant="secondary" sound="copy" leadingIcon={<Icon of={CopyIcon} />}>
          コピー
        </Button>
        <Button variant="danger" sound="trash" leadingIcon={<Icon of={TrashIcon} />}>
          削除
        </Button>
      </div>
    </Card>
  );
}

function TogglesCard() {
  return (
    <Card title="切り替え" description="オンは上がる音、オフは下がる音">
      <div className="stack">
        <Switch label="自動で保存する" defaultChecked />
        <Switch label="機内モード" />
        <Checkbox label="利用規約に同意する" />
        <Slider label="明るさ" defaultValue={60} />
      </div>
    </Card>
  );
}

function LayersCard() {
  const [modal, setModal] = useState(false);
  const [drawer, setDrawer] = useState(false);
  return (
    <Card title="開く・閉じる" description="ボタンの音とは重ならず、開閉の音だけが鳴ります">
      <div className="row">
        <Button variant="outline" onClick={() => setModal(true)}>
          モーダルを開く
        </Button>
        <Button variant="outline" leadingIcon={<Icon of={MenuIcon} />} onClick={() => setDrawer(true)}>
          ドロワーを開く
        </Button>
      </div>
      <Accordion
        items={[
          { value: 'why', title: '同時に起きた音はどうなる？', content: 'もっとも大事な 1 つだけが鳴ります。' },
          { value: 'first', title: '最初の音が鳴らないときは？', content: 'ブラウザの制限で、ページを一度クリックするまで鳴りません。' },
        ]}
      />
      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="変更を保存しますか？"
        description="保存しないと、この変更は失われます。"
        footer={
          <>
            <Button variant="outline" onClick={() => setModal(false)}>
              保存しない
            </Button>
            <Button sound="success" onClick={() => setModal(false)}>
              保存する
            </Button>
          </>
        }
      />
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="メニュー">
        <p>Esc キーか、外側のクリックでも閉じられます。</p>
      </Drawer>
    </Card>
  );
}

function ToastCard() {
  const { toast } = useToast();
  const [alert, setAlert] = useState(true);
  return (
    <Card title="知らせる" description="種類に合う音とアイコンが付きます">
      <div className="row">
        <Button variant="outline" onClick={() => toast({ title: '保存しました', variant: 'success' })}>
          成功
        </Button>
        <Button
          variant="outline"
          onClick={() => toast({ title: '容量が残りわずかです', description: '不要なファイルを整理してください。', variant: 'warning' })}
        >
          警告
        </Button>
        <Button
          variant="outline"
          onClick={() => toast({ title: '送信できませんでした', description: '接続を確かめて、もう一度お試しください。', variant: 'danger' })}
        >
          エラー
        </Button>
        <Button variant="outline" onClick={() => toast({ title: '新しいメッセージが届きました' })}>
          お知らせ
        </Button>
      </div>
      {alert ? (
        <Alert variant="info" title="メンテナンスのお知らせ" onClose={() => setAlert(false)}>
          日曜の 2 時から 4 時まで停止します。
        </Alert>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setAlert(true)}>
          お知らせを再表示
        </Button>
      )}
    </Card>
  );
}

function NavigationCard() {
  const [tags, setTags] = useState(['デザイン', 'React', '効果音']);
  return (
    <Card title="移動する">
      <Tabs
        label="期間"
        items={[
          { value: 'day', label: '日', content: '今日の記録は 12 件です。' },
          { value: 'week', label: '週', content: '今週の記録は 64 件です。' },
          { value: 'month', label: '月', content: '今月の記録は 251 件です。' },
        ]}
      />
      <Pagination pageCount={5} variant="outline" size="sm" />
      <div className="row">
        {tags.map((tag) => (
          <Tag key={tag} onRemove={() => setTags(tags.filter((other) => other !== tag))}>
            {tag}
          </Tag>
        ))}
        {tags.length === 0 && (
          <Button variant="ghost" size="sm" sound="undo" onClick={() => setTags(['デザイン', 'React', '効果音'])}>
            タグを元に戻す
          </Button>
        )}
      </div>
    </Card>
  );
}

function InputsCard() {
  return (
    <Card title="入力する" description="欄の種類に合うアイコンが入ります">
      <div className="stack">
        <TextInput type="search" aria-label="検索" placeholder="キーワードで検索" clearable />
        <TextInput type="email" label="メールアドレス" placeholder="name@example.com" />
        <TextInput type="password" label="パスワード" error="8 文字以上で入力してください" defaultValue="1234" />
      </div>
    </Card>
  );
}

function TypographyCard() {
  return (
    <Card title="読む" description="書体、字間、見出しの飾りもテーマで変わります">
      <Heading level={3} decoration="theme" eyebrow="お知らせ">
        夏季休業について
      </Heading>
      <Prose size="sm">
        <p>
          <mark>8 月 12 日から 15 日まで</mark>休業します。お急ぎのご用件は、<em>前日の正午</em>までにご連絡ください。
        </p>
        <blockquote>
          <p>休業中のお問い合わせには、16 日から順にお返事します。</p>
        </blockquote>
      </Prose>
    </Card>
  );
}

function SoundTable() {
  const { play } = useSound();
  const columns: DataTableColumn<SoundRow>[] = [
    {
      key: 'label',
      header: '効果音',
      sortable: true,
      render: (row) => (
        <Button variant="ghost" size="sm" sound={row.id} onClick={() => play(row.id)}>
          <IconLabel icon={PlayIcon}>{row.label}</IconLabel>
        </Button>
      ),
    },
    { key: 'id', header: '名前', sortable: true, render: (row) => <code>{row.id}</code> },
    { key: 'category', header: '分類', sortable: true, nowrap: true },
  ];
  return <DataTable caption="効果音" columns={columns} rows={soundRows} rowKey={(row) => row.id} pageSize={8} searchable size="sm" />;
}
