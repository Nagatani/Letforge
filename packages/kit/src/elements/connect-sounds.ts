import type { Controller } from '../core/controller';
import type { SoundId } from '../core/engine';
import type { SoundEvent, SoundSetting } from '../core/events';

/** `data-sound="trash"` で音を指定し、`data-sound="none"` で無音にする。 */
const settingOf = (host: Element): SoundSetting | undefined => {
  const value = host.getAttribute('data-sound');
  return value === null ? undefined : value === 'none' ? false : (value as SoundId);
};

const PRESS: Record<string, SoundEvent> = {
  primary: 'press.primary',
  secondary: 'press.secondary',
  outline: 'press.outline',
  ghost: 'press.ghost',
  danger: 'press.danger',
};

/** `tl-*` 要素の操作に音を付ける。イベントを root で受けるので、あとから増えた要素にも効く。 */
export function connectSounds(root: Document | HTMLElement, { emit, play }: Controller): () => void {
  const abort = new AbortController();
  const listen = (type: string, handler: (event: CustomEvent, host: Element) => void) =>
    root.addEventListener(
      type,
      (event) => {
        if (!event.defaultPrevented && event.target instanceof Element) handler(event as CustomEvent, event.target);
      },
      { signal: abort.signal },
    );

  // preventDefault() はリンクやフォームでも普通に使われるので、クリックでは取り消しとみなさない
  root.addEventListener(
    'click',
    (event) => {
      const host = event.target instanceof Element ? event.target.closest('tl-button, [data-sound]') : null;
      if (!host) return;
      const setting = settingOf(host);
      if (host.localName === 'tl-button') {
        emit(PRESS[host.getAttribute('variant') ?? 'primary'] ?? 'press.primary', setting);
      } else if (setting && !host.localName.startsWith('tl-')) {
        play(setting);
      }
    },
    { signal: abort.signal },
  );

  listen('tl-change', ({ detail }, host) => {
    const setting = settingOf(host);
    if (host.localName === 'tl-switch') emit(detail.checked ? 'toggle.on' : 'toggle.off', setting);
    if (host.localName === 'tl-checkbox') emit(detail.checked ? 'check.on' : 'check.off', setting);
    if (host.localName === 'tl-tabs') emit('tab.change', setting);
    if (host.localName === 'tl-slider') emit('slide.change', setting);
  });
  listen('tl-toggle', ({ detail }, host) => {
    emit(detail.open ? 'disclosure.open' : 'disclosure.close', settingOf(host.closest('[data-sound]') ?? host));
  });
  listen('tl-close', (_event, host) => {
    if (host.localName === 'tl-alert' || host.localName === 'tl-banner') emit('alert.close', settingOf(host));
  });

  // close() による終了ではイベントが起きないため、tl-modal は open 属性の変化で見分ける
  const observer = new MutationObserver((records) => {
    for (const { target, oldValue } of records) {
      const host = target as Element;
      const open = host.hasAttribute('open');
      if (host.localName !== 'tl-modal' || open === (oldValue !== null)) continue;
      emit(open ? 'modal.open' : 'modal.close', settingOf(host));
    }
  });
  observer.observe(root, { subtree: true, attributeFilter: ['open'], attributeOldValue: true });

  return () => {
    abort.abort();
    observer.disconnect();
  };
}
