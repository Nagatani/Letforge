import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { LetforgeProvider, ToastProvider } from '@letforge/kit/react';
import { catalog } from 'virtual:letforge-catalog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { isTasks, remove, restore, SAMPLE, select, toggle } from '../src/lib/tasks';

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
vi.stubGlobal('scrollTo', () => {});

let root: Root;
const open = (hash: string) => {
  location.hash = hash;
  root = createRoot(document.body.appendChild(document.createElement('div')));
  act(() =>
    root.render(
      <LetforgeProvider engine={null}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </LetforgeProvider>,
    ),
  );
};
const find = (selector: string, text = '') => {
  const found = [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.includes(text));
  if (!found) throw new Error(`${selector}「${text}」が見つかりません`);
  return found;
};
const click = (selector: string, text?: string) => act(() => find(selector, text).click());

beforeEach(() => localStorage.clear());
afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
});

describe('画面', () => {
  it('プリセットのカードで、画面全体とヘッダーのテーマが変わる', () => {
    open('#/');
    click('.preset-card', 'Cyber');
    expect(document.documentElement.dataset.theme).toBe('cyber');
    expect(find('.presets [role="combobox"]').textContent).toContain('Cyber');
  });

  it('タスクを削除しても、「元に戻す」で同じ位置に戻る', () => {
    open('#/tasks');
    const titles = () => [...document.querySelectorAll('.tasks label')].map((el) => el.textContent);
    const before = titles();
    click(`[aria-label="「${before[1]}」を削除"]`);
    expect(titles()).toHaveLength(before.length - 1);
    click('button', '元に戻す');
    expect(titles()).toEqual(before);
  });

  it('稟議書は、入力から決裁まで進める', async () => {
    open('#/application');
    click('button', '確認へ進む');
    expect(find('tfoot tr:last-child').textContent).toBe('合計2,151,600');
    click('button', '提出する');
    click('.row button', '決裁する');
    await act(async () => find('[role="alertdialog"] button', '決裁する').click());
    expect(find('main header', '稟議書').textContent).toContain('決裁済み');
  });

  it('アイコンの描き方を選ぶと、部品の中のアイコンも変わる', () => {
    open('#/');
    click('.icon-card', 'Retro 8-bit');
    expect(document.querySelector('.presets svg')!.getAttribute('stroke')).toBeNull();
  });

  it('コマンドビルダーは、どの形式でも選んだ部品をすべて含める', () => {
    open('#/builder');
    const command = () => find('.command').textContent;
    expect(command()).toMatch(/tgz add button modal toast --format react-modules --with-sound --with-icons$/);
    click('label', '一覧 list');
    expect(command()).toMatch(/add button modal toast --format .* --templates list$/);
    expect(find('aside').textContent).toContain('データテーブル');
    click('input[value="wc"]');
    expect(command()).not.toContain('--templates');
    expect(command()).toMatch(/tgz add button modal toast --format wc/);
    click('label', '画面の校正パネルを付ける');
    expect(command()).toMatch(/--with-inspector$/);
    click('label', '画面の校正パネルを付ける');
    click('button', '選択を外す');
    expect(command()).toBe('部品・画面のひな形・アイコン・動きのどれかを選んでください');
  });

  it('作ったテーマを、コマンドと URL で同じように再現できる', () => {
    open('#/theme/1.soft.ff7a00.large.serif.modern.dream');
    expect(find('.command').textContent).toMatch(/init --theme 1\.soft\.ff7a00\.large\.serif\.modern\.dream$/);
    expect(document.documentElement.dataset.theme).toBe('soft');
    expect(find('style').textContent).toContain("[data-theme='soft']");
    click('button', 'Soft に戻す');
    expect(find('.command').textContent).toMatch(/init --theme 1\.soft$/);
  });

  it('設定は、入力に誤りがあれば保存しない', () => {
    open('#/settings');
    const input = find('input[type="email"]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'x');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    click('button[type="submit"]');
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('タスクの操作', () => {
  it('完了・削除・復元・絞り込みが、元の配列を変えずに動く', () => {
    const [first] = SAMPLE;
    expect(toggle(SAMPLE, first!.id, true)[0]!.done).toBe(true);
    expect(first!.done).toBe(false);
    const rest = remove(SAMPLE, first!.id);
    expect(restore(rest, first!, 0)).toEqual(SAMPLE);
    expect(restore(SAMPLE, first!, 0)).toEqual(SAMPLE); // 二重に戻さない
    expect(select(SAMPLE, 'done', 'LETFORGE')).toHaveLength(1);
    expect(isTasks(SAMPLE)).toBe(true);
    expect(isTasks([{ id: 1 }])).toBe(false);
  });

  it('目録に部品・アイコン・効果音がそろっている', () => {
    expect([catalog.components.length, catalog.icons.length, catalog.sounds.length]).toEqual([66, 298, 86]);
  });
});
