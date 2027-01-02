import { TrashIcon } from 'glyphlet/react';
import { TrashIcon as SwitchableTrashIcon } from 'glyphlet/react/switchable';
import { act, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ICON_ROLES } from '../src/core';
import {
  Accordion,
  Alert,
  Banner,
  Button,
  Checkbox,
  DataTable,
  Icon,
  IconButton,
  LetforgeProvider,
  Menu,
  Modal,
  NumberInput,
  Pagination,
  RadioGroup,
  SegmentedControl,
  Slider,
  Switch,
  Tabs,
  Tag,
  TagInput,
  TextInput,
  ToastProvider,
  TreeView,
  useToast,
  type ToastOptions,
} from '../src/react';
import { iconSet } from '../src/react/icon-set';
import { $, byText, click, render, renderKit } from './helpers';

describe('音の配線', () => {
  it('Button は variant に応じた音を鳴らし、元の onClick も呼ぶ', () => {
    const onClick = vi.fn();
    const { heard } = renderKit(
      <>
        <Button onClick={onClick}>保存</Button>
        <Button variant="outline">戻る</Button>
        <Button sound="copy">コピー</Button>
        <Button sound={false}>無音</Button>
        <Button loading>処理中</Button>
        <IconButton label="削除" icon={<i />} />
      </>,
    );
    click(byText('button', '保存'));
    expect(onClick).toHaveBeenCalledOnce();
    expect(heard()).toEqual(['buttonPrimary']);
    click(byText('button', '戻る'));
    expect(heard()).toEqual(['buttonSecondary']);
    click(byText('button', 'コピー'));
    expect(heard()).toEqual(['copy']);
    click(byText('button', '無音'));
    click(byText('button', '処理中'));
    expect(heard()).toEqual([]);
    click($('[aria-label="削除"]'));
    expect(heard()).toEqual(['softTap']);
  });

  it('切り替えボタンは、オンとオフで違う音になる', () => {
    const Toggle = () => {
      const [pressed, setPressed] = useState(false);
      return <><Button pressed={pressed} onClick={() => setPressed(!pressed)}>太字</Button><IconButton pressed label="消音" icon={<i />} /></>;
    };
    const { heard } = renderKit(<Toggle />);
    click(byText('button', '太字'));
    expect(heard()).toEqual(['toggleOn']);
    click(byText('button', '太字'));
    expect(heard()).toEqual(['toggleOff']);
    expect(byText('button', '太字').dataset.variant).toBe('outline');
    click($('[aria-label="消音"]'));
    expect(heard()).toEqual(['toggleOff']);
  });

  it('オンとオフ、開くと閉じるで違う音になる', () => {
    const { heard } = renderKit(
      <>
        <Switch aria-label="通知" />
        <Checkbox aria-label="同意" />
        <Accordion items={[{ value: 'a', title: '質問', content: '答え' }]} />
      </>,
    );
    const expectPair = (el: HTMLElement, sounds: string[]) => {
      click(el);
      const first = heard();
      click(el);
      expect([...first, ...heard()]).toEqual(sounds);
    };
    expectPair($('[aria-label="通知"]'), ['toggleOn', 'toggleOff']);
    expectPair($('[aria-label="同意"]'), ['checkboxOn', 'checkboxOff']);
    expectPair(byText('button', '質問'), ['expand', 'collapse']);
  });

  it('選択・タブ・ページ送り・タグの削除で鳴る', () => {
    const { heard } = renderKit(
      <>
        <RadioGroup aria-label="色" options={[{ value: 'r', label: '赤' }]} />
        <Tabs label="設定" items={[{ value: 'a', label: '一般' }, { value: 'b', label: '通知' }]} />
        <Pagination pageCount={3} />
        <Tag onRemove={() => {}}>下書き</Tag>
      </>,
    );
    click($('input[type="radio"]'));
    expect(heard()).toEqual(['select']);
    click(byText('[role="tab"]', '通知'));
    expect(heard()).toEqual(['tabSwitch']);
    click($('[aria-label="次のページ"]'));
    expect(heard()).toEqual(['swipe']);
    click($('[aria-label="下書きを削除"]'));
    expect(heard()).toEqual(['trash']);
  });

  it('NumberInput は、増えたか減ったかで違う音になる', () => {
    const Controlled = () => {
      const [value, setValue] = useState<number | null>(5);
      return <NumberInput aria-label="数量" value={value} onValueChange={setValue} />;
    };
    const { heard } = renderKit(
      <>
        <Controlled />
        <NumberInput aria-label="予備" min={0} />
      </>,
    );
    const buttons = (label: string) => document.querySelectorAll<HTMLElement>(`[aria-label="${label}"]`);
    click(buttons('増やす')[0]!);
    expect(heard()).toEqual(['increase']);
    click(buttons('減らす')[0]!);
    expect(heard()).toEqual(['decrease']);
    click(buttons('増やす')[1]!); // 空欄から
    expect(heard()).toEqual(['increase']);
    click(buttons('増やす')[1]!);
    expect(heard()).toEqual(['increase']);
    click(buttons('減らす')[1]!);
    expect(heard()).toEqual(['decrease']);
  });

  it('Slider は、速く動かしても鳴らしすぎない', () => {
    const { heard } = renderKit(<Slider aria-label="音量" />);
    const input = $<HTMLInputElement>('input');
    const move = (value: number) =>
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, String(value));
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    move(10);
    const first = heard();
    move(20);
    expect([...first, ...heard()]).toEqual(['typing']);
    vi.advanceTimersByTime(100);
    move(30);
    expect(heard()).toEqual(['typing']);
  });

  it('Modal は、開いた音と閉じた音を鳴らす。閉じるボタンの音とは重ならない', () => {
    const Demo = () => {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button onClick={() => setOpen(true)}>開く</Button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="確認"
            footer={<Button onClick={() => setOpen(false)}>取消</Button>}
          />
        </>
      );
    };
    const { heard } = renderKit(<Demo />);
    expect(heard()).toEqual([]);
    click(byText('button', '開く'));
    expect(heard()).toEqual(['popupOpen']);
    click(byText('button', '取消'));
    expect(heard()).toEqual(['popupClose']);
  });
});

describe('Toast', () => {
  it('variant に合う音とアイコンが付き、loading 中は鳴らさない', () => {
    const show: { toast?: (options: ToastOptions) => string } = {};
    const Capture = () => {
      show.toast = useToast().toast;
      return null;
    };
    const { heard } = renderKit(<ToastProvider><Capture /></ToastProvider>);
    act(() => void show.toast!({ id: 'a', title: '保存中', loading: true }));
    expect(heard()).toEqual([]);
    act(() => void show.toast!({ id: 'a', title: '保存しました', variant: 'success' }));
    expect(heard()).toEqual(['success']);
    const icon = $('[aria-label="通知"] svg');
    expect(icon.getAttribute('stroke-width')).toBe('1.75'); // minimal の線幅
  });
});

describe('アイコンの連動', () => {
  it('プリセットを切り替えると、描き方が変わる', () => {
    const { ref } = renderKit(<Icon of={TrashIcon} />);
    const tone = () => document.querySelector('svg [data-layer="tone"]');
    expect(tone()).toBeNull();
    act(() => ref.api.setPreset('soft'));
    expect(tone()).not.toBeNull();
    act(() => ref.api.setPreset('brutal'));
    expect(tone()).toBeNull();
    expect($('svg').getAttribute('stroke-width')).toBe('2.75');
  });

  it('ドット絵に切り替わるのは対応したアイコンだけで、線画専用のものは太い線のまま表示する', () => {
    renderKit(<><Icon of={SwitchableTrashIcon} /><Icon of={TrashIcon} /></>, { initial: { preset: 'brutal' } });
    const [retro, outline] = document.querySelectorAll('svg');
    expect(retro!.getAttribute('shape-rendering')).toBe('crispEdges');
    expect(outline!.getAttribute('stroke-width')).toBe('2.75');
  });

  it('TextInput は type に合うアイコンを入れ、null で消せる', () => {
    renderKit(
      <>
        <TextInput aria-label="検索" type="search" />
        <TextInput aria-label="名前" />
        <TextInput aria-label="宛先" type="email" leadingIcon={null} />
      </>,
    );
    const icons = (label: string) => $(`[aria-label="${label}"]`).parentElement!.querySelectorAll('svg').length;
    expect([icons('検索'), icons('名前'), icons('宛先')]).toEqual([1, 0, 0]);
  });

  it('Alert と DataTable のアイコンが Glyphlet のものになり、音も鳴る', () => {
    const { heard } = renderKit(
      <>
        <Alert variant="success" onClose={() => {}}>完了</Alert>
        <DataTable
          caption="表"
          columns={[{ key: 'name', header: '名前', sortable: true }]}
          rows={[{ name: 'b' }, { name: 'a' }]}
          rowKey={(row) => row.name}
          pageSize={1}
          selection={{ selected: [], onChange: () => {} }}
        />
      </>,
    );
    expect($('[role="status"] svg').getAttribute('stroke-width')).toBe('1.75');
    expect($('th button svg').getAttribute('stroke-width')).toBe('1.75');
    click(byText('th button', '名前'));
    expect(heard()).toEqual(['softTap']);
    click($('[aria-label="次のページ"]'));
    expect(heard()).toEqual(['swipe']);
    click($('tbody input'));
    expect(heard()).toEqual(['checkboxOn']);
    click($('[role="status"] [aria-label="閉じる"]'));
    expect(heard()).toEqual(['popupClose']);
  });

  it('React 版のアイコンが、役割の対応表と一致している', () => {
    const pascal = (name: string) => name.replace(/(?:^|-)(\w)/g, (_, char: string) => char.toUpperCase());
    const names = Object.entries(iconSet).map(([role, icon]) => [role, icon.displayName]);
    expect(names).toEqual(Object.entries(ICON_ROLES).map(([role, name]) => [role, `${pascal(name)}Icon`]));
  });
});

describe('Provider', () => {
  it('なくても、既定のテーマで描画できる', () => {
    expect(() => render(<Alert title="お知らせ" />)).not.toThrow();
  });

  it('サーバー側でも描画できる', () => {
    const html = renderToString(
      <LetforgeProvider initial={{ preset: 'soft' }}>
        <Icon of={TrashIcon} />
      </LetforgeProvider>,
    );
    expect(html).toContain('data-layer="tone"');
  });
});

describe('追加した部品', () => {
  it('開閉・選択・取り消しで、対応する音が 1 つずつ鳴る', () => {
    const { heard } = renderKit(
      <>
        <Menu label="操作" items={[{ id: 'copy', label: '複製' }]} />
        <SegmentedControl label="期間" options={[{ value: 'm', label: '月次' }, { value: 'y', label: '年次' }]} />
        <TagInput aria-label="宛先" defaultValue={['総務部']} />
        <TreeView label="文書" nodes={[{ id: 'a', label: '規程', children: [{ id: 'b', label: '就業規則' }] }]} />
        <Banner onClose={() => {}}>点検のお知らせ</Banner>
      </>,
    );
    click(byText('button', '操作'));
    expect(heard()).toEqual(['popupOpen']);
    click($('[role="menuitem"]'));
    expect(heard()).toEqual(['softTap']);
    click($('input[value="y"]'));
    expect(heard()).toEqual(['select']);
    click($('[aria-label*="総務部"]'));
    expect(heard()).toEqual(['trash']);
    click($('[role="treeitem"] svg').parentElement!);
    expect(heard()).toEqual(['expand']);
    click($('[aria-label="閉じる"]'));
    expect(heard()).toEqual(['popupClose']);
  });

  it('部品が内側で使うアイコンも、描き方に合わせて変わる', () => {
    const fill = () => $('input').parentElement!.querySelector('svg')!.getAttribute('fill');
    const { ref } = renderKit(<Checkbox aria-label="同意" defaultChecked />);
    expect(fill()).toBe('none');
    act(() => ref.api.update({ icon: { variant: 'retro' } }));
    expect(fill()).toBe('currentColor');
    act(() => ref.api.setPreset('formal'));
    expect(fill()).toBe('none');
  });
});
