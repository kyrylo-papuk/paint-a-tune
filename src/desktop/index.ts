// Рабочий стол компьютера в комнате: ярлыки того, что на нём «установлено», и панель снизу с часами.
// Новое приложение появляется здесь само — достаточно добавить его в apps/registry.ts с place: 'desktop'.
import './desktop.css';
import { APPS } from '@/apps/registry';
import { clocks } from '@/config';
import { lang, t } from '@/core/i18n';
import { session } from '@/core/session';
import { openLayer, type Layer } from '@/ui/layers';
import { openApp } from '@/ui/window';
import { paintWallpaper } from './wallpaper';

let current: Layer | null = null;

export function openDesktop(): void {
  if (current && !current.closed) return;
  let stop: () => void = () => {};
  const layer = current = openLayer('desktop-layer', { hash: 'desktop', label: t('computer'), onClose: () => stop() });
  layer.el.innerHTML = `<div class="desk">
    <canvas class="desk-wall" aria-hidden="true"></canvas>
    <div class="desk-icons"></div>
    <footer class="desk-bar"><button type="button" class="desk-off"></button><span class="desk-gap"></span><div class="desk-clocks"></div></footer>
  </div>`;

  const grid = layer.el.querySelector<HTMLElement>('.desk-icons')!;
  for (const app of Object.values(APPS)) {
    if (app.place !== 'desktop') continue;
    const icon = document.createElement('button');
    icon.type = 'button';
    icon.className = 'desk-icon';
    icon.innerHTML = '<span class="desk-ico" aria-hidden="true"></span><span class="desk-name"></span>';
    const art = icon.querySelector<HTMLElement>('.desk-ico')!;
    art.classList.add('is-' + app.id);
    if (app.folder) art.classList.add('is-folder');
    art.textContent = app.icon;
    icon.querySelector('.desk-name')!.textContent = t(app.title);
    icon.onclick = () => void openApp(app.id);
    grid.append(icon);
  }

  const off = layer.el.querySelector<HTMLButtonElement>('.desk-off')!;
  off.textContent = t('desktopOff');
  off.onclick = () => layer.close();

  // часы: у каждого из нас своё время
  const clockBox = layer.el.querySelector<HTMLElement>('.desk-clocks')!;
  const faces = clocks.map(({ who, zone }) => {
    const el = document.createElement('span');
    el.className = 'desk-clock' + (who === session.me ? ' is-me' : '');
    el.innerHTML = '<span class="desk-clock-who"></span><time></time>';
    el.querySelector('.desk-clock-who')!.textContent = session.names[who];
    clockBox.append(el);
    const format = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zone });
    return (now: Date): void => { el.querySelector('time')!.textContent = format.format(now); };
  });
  const tick = (): void => { const now = new Date(); for (const face of faces) face(now); };
  tick();
  const timer = setInterval(tick, 15000);

  const unpaint = paintWallpaper(layer.el.querySelector<HTMLCanvasElement>('.desk-wall')!);
  stop = () => {
    clearInterval(timer);
    unpaint();
  };
  grid.querySelector<HTMLButtonElement>('.desk-icon')?.focus({ preventScroll: true });
}
