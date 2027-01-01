import { readFileSync } from 'node:fs';
import 'trellislet/web-components';
import { afterEach, describe, expect, it } from 'vitest';
import { COMPONENTS } from '../src/core/components';
import { startLetforge, type Letforge } from '../src/elements';
import { $, fakeEngine } from './helpers';

let running: Letforge | undefined;
afterEach(() => running?.stop());

function start(html: string) {
  document.body.innerHTML = html;
  const fake = fakeEngine();
  running = startLetforge({ engine: fake.engine, initial: { mode: 'light' } });
  return { ...fake, letforge: running };
}

/** MutationObserver の通知を待ってから、鳴った音を返す。 */
async function after(heard: () => string[]) {
  await Promise.resolve();
  return heard();
}

const inner = (host: Element, selector: string) => $(selector, host.shadowRoot!);
const strokes = (host: Element) => host.shadowRoot!.querySelector('svg')?.getAttribute('stroke-width');

describe('startLetforge', () => {
  it('ボタンと切り替えの操作に音が付く', async () => {
    const { heard } = start(`
      <tl-button>保存</tl-button>
      <tl-button id="quiet" data-sound="none">無音</tl-button>
      <tl-button id="busy" loading>処理中</tl-button>
      <tl-switch>通知</tl-switch>
      <button id="plain" data-sound="copy">コピー</button>`);
    inner($('tl-button'), 'button').click();
    expect(heard()).toEqual(['buttonPrimary']);
    inner($('#quiet'), 'button').click();
    inner($('#busy'), 'button').click();
    expect(heard()).toEqual([]);
    inner($('tl-switch'), 'input').click();
    expect(heard()).toEqual(['toggleOn']);
    $('#plain').click();
    expect(heard()).toEqual(['copy']);
  });

  it('モーダルは、イベントの起きない close() でも閉じた音が鳴る', async () => {
    const { heard } = start('<tl-modal heading="確認"></tl-modal>');
    const modal = $('tl-modal') as HTMLElementTagNameMap['tl-modal'];
    modal.show();
    expect(await after(heard)).toEqual(['popupOpen']);
    modal.close();
    expect(await after(heard)).toEqual(['popupClose']);
  });

  it('あとから増えた要素にもアイコンが入り、テーマに追従する', async () => {
    const { letforge } = start('<tl-input type="email" label="メール"></tl-input>');
    expect($('tl-input > lf-icon').getAttribute('name')).toBe('mail');
    document.body.insertAdjacentHTML('beforeend', '<tl-alert variant="danger">失敗</tl-alert>');
    await Promise.resolve();
    const icon = $('tl-alert > lf-icon');
    expect(icon.getAttribute('name')).toBe('x-circle');
    $('tl-alert').setAttribute('variant', 'success');
    await Promise.resolve();
    expect(icon.getAttribute('name')).toBe('check-circle');
    letforge.setPreset('brutal');
    expect(icon.shadowRoot!.querySelector('svg')?.getAttribute('shape-rendering')).toBe('crispEdges');
    letforge.update({ icon: { variant: 'outline' } });
    expect(strokes(icon)).toBe('2.75');
    expect(document.documentElement.dataset.theme).toBe('brutal');
  });

  it('利用者が入れたアイコンには触れない', () => {
    start('<tl-alert><lf-icon slot="icon" name="bell" label="お知らせ"></lf-icon></tl-alert>');
    expect(document.querySelectorAll('lf-icon')).toHaveLength(1);
    expect(inner($('lf-icon'), 'title').textContent).toBe('お知らせ');
  });

  it('stop() で連動が止まる', () => {
    const { letforge, heard } = start('<tl-button>保存</tl-button>');
    letforge.stop();
    inner($('tl-button'), 'button').click();
    expect(heard()).toEqual([]);
  });
});

it('要素が内側で使うアイコンも描き方に合わせて変わり、バナーを閉じると音が鳴る', () => {
  const { heard, letforge } = start('<tl-checkbox checked>同意</tl-checkbox><tl-banner closable>お知らせ</tl-banner>');
  const fill = () => $('tl-checkbox').shadowRoot!.querySelector('svg')!.getAttribute('fill');
  expect(fill()).toBe('none');
  letforge.update({ icon: { variant: 'retro' } });
  expect(fill()).toBe('currentColor');
  letforge.setPreset('minimal');
  expect(fill()).toBe('none');
  inner($('tl-banner'), 'button').click();
  expect(heard()).toEqual(['popupClose']);
});

describe('Web Components の音', () => {
  const inside = (tag: string, selector: string) => inner($(tag), selector);

  it.each<[string, string, (tag: string) => void, string[]]>([
    ['tl-radio-group', '<option value="a">A</option>', (tag) => inside(tag, 'input').click(), ['select']],
    ['tl-number-input', '', (tag) => inside(tag, '[aria-label="増やす"]').click(), ['increase']],
    ['tl-number-input', '', (tag) => inside(tag, '[aria-label="減らす"]').click(), ['decrease']],
    ['tl-tag', 'A', (tag) => inside(tag, 'button').click(), ['trash']],
    ['tl-popover', '', (tag) => inside(tag, 'button').click(), ['popupOpen']],
    ['tl-toast', '', () => ($('tl-toast') as HTMLElementTagNameMap['tl-toast']).toast({ title: 'x', variant: 'success' }), ['success']],
    ['tl-drawer', '', () => ($('tl-drawer') as HTMLElementTagNameMap['tl-drawer']).show(), ['drawerOpen']],
    ['tl-confirm-dialog', '', () => ($('tl-confirm-dialog') as HTMLElementTagNameMap['tl-confirm-dialog']).show(), ['popupOpen']],
  ])('%s の操作で鳴る', async (tag, children, act, want) => {
    const { heard } = start(`<${tag} label="x" value="${tag === 'tl-number-input' ? 3 : ''}" removable>${children}</${tag}>`);
    act(tag);
    expect(await after(heard)).toEqual(want);
  });

  it('消したときは、値の変化ではなく消した音だけが鳴る', () => {
    const { heard } = start(`<tl-tag-input label="x" value='["a"]'></tl-tag-input>`);
    inner(inside('tl-tag-input', 'tl-tag'), 'button').click();
    expect(heard()).toEqual(['trash']);
  });

  it('切り替えボタンは、切り替わったあとの状態に合う音だけを鳴らす', () => {
    const { heard } = start('<tl-button pressed="false">太字</tl-button>');
    inner($('tl-button'), 'button').click();
    expect(heard()).toEqual(['toggleOn']);
    inner($('tl-button'), 'button').click();
    expect(heard()).toEqual(['toggleOff']);
  });

  it('tl-toast は、利用者が閉じたときだけ鳴る', async () => {
    const { heard } = start('<tl-toast></tl-toast>');
    const region = $('tl-toast') as HTMLElementTagNameMap['tl-toast'];
    region.toast({ title: 'x' });
    await after(heard);
    inner(region, '[aria-label="通知を閉じる"]').click();
    expect(await after(heard)).toEqual(['vanish']);
    region.dismiss(region.toast({ title: 'y' }));
    expect(await after(heard)).toEqual(['message']);
  });

  it('音を持つ部品は、どの要素でも配線されている', () => {
    const source = readFileSync('src/elements/connect-sounds.ts', 'utf8');
    const own = ['icon-button', 'text-input', 'progress-bar'];
    const silent = Object.entries(COMPONENTS)
      .filter(([name, { events }]) => events.length > 0 && !own.includes(name) && !['tag', 'accordion', 'toast'].includes(name))
      .filter(([name]) => !source.includes(`tl-${name}`));
    expect(silent.map(([name]) => name)).toEqual([]);
  });
});
