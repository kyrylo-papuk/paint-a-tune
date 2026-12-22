// Окно приложения: рамка с заголовком и крестиком, внутри — сама часть сайта, которая подгружается при открытии.
import { APPS, type AppId } from '@/apps/registry';
import { t } from '@/core/i18n';
import { openLayer } from './layers';

export async function openApp(id: AppId, arg?: string): Promise<void> {
  const def = APPS[id], title = t(def.title);
  let cleanup: (() => void) | void;
  const layer = openLayer(`app-layer frame-${def.frame}`, { hash: id, label: title, onClose: () => cleanup?.() });
  layer.el.innerHTML = `<div class="win">
    <header class="win-bar"><span class="win-icon" aria-hidden="true"></span><h2 class="win-title"></h2><button type="button" class="win-close"><span aria-hidden="true">✕</span></button></header>
    <div class="win-body"><p class="win-note"></p></div></div>`;
  const body = layer.el.querySelector<HTMLElement>('.win-body')!, close = layer.el.querySelector<HTMLButtonElement>('.win-close')!;
  layer.el.querySelector('.win-icon')!.textContent = def.icon;
  layer.el.querySelector('.win-title')!.textContent = title;
  layer.el.querySelector('.win-note')!.textContent = t('loading');
  close.setAttribute('aria-label', t(def.frame === 'full' ? 'backToRoom' : 'close'));
  close.onclick = () => layer.close();
  close.focus();
  try {
    const app = await def.load();
    if (layer.closed) return;
    const root = document.createElement('div');
    root.className = `app-root app-${id}`;
    body.replaceChildren(root);
    cleanup = app.mount(root, arg);
  } catch (err) {
    console.error(err);
    if (!layer.closed) layer.el.querySelector('.win-note')!.textContent = t('loadFailed');
  }
}
