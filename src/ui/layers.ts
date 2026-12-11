// Слои поверх комнаты: рабочий стол компьютера, окна, письмо. Закрываются крестиком, Esc и кнопкой «назад» в браузере и на телефоне.
// Кроме слоёв бывают «шаги» — режимы самой комнаты (квартира с человечками): окна у них нет, но «назад» возвращает из них так же.
export interface Layer {
  readonly el: HTMLElement;
  readonly closed: boolean;
  close(): void;
}
interface Entry extends Layer { closed: boolean; onClose?: () => void; opener: Element | null; step?: boolean }

const host = document.getElementById('ui')!;
const stack: Entry[] = [];
const watchers = new Set<(count: number) => void>();
const notify = (): void => {   // шаги комнату не закрывают — считаем только настоящие слои
  const count = stack.filter(entry => !entry.step).length;
  for (const fn of watchers) fn(count);
};

function drop(): void {
  const entry = stack.pop();
  if (!entry) return;
  entry.closed = true;
  entry.el.remove();
  try { entry.onClose?.(); } catch (err) { console.warn(err); }
  if (entry.opener instanceof HTMLElement && entry.opener.isConnected) entry.opener.focus();
  notify();
}

// каждый слой — запись в истории: «назад» закрывает верхний слой, а не уводит с сайта
addEventListener('popstate', e => {
  const depth = Number((e.state as { layers?: number } | null)?.layers ?? 0);
  while (stack.length > depth) drop();
});
addEventListener('keydown', e => {
  const top = stack[stack.length - 1];
  if (e.key !== 'Escape' || e.defaultPrevented || !top || top.step || document.querySelector('.modal')) return;
  e.preventDefault();
  top.close();
});

export function openLayer(className: string, options: { hash?: string; label?: string; onClose?: () => void } = {}): Layer {
  const el = document.createElement('section');
  el.className = 'layer ' + className;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  if (options.label) el.setAttribute('aria-label', options.label);
  host.append(el);
  const entry: Entry = {
    el, closed: false, onClose: options.onClose, opener: document.activeElement,
    close() { const i = stack.indexOf(entry); if (i >= 0) history.go(i - stack.length); },
  };
  stack.push(entry);
  history.pushState({ layers: stack.length }, '', options.hash ? '#' + options.hash : location.href);
  notify();
  return entry;
}

/** Шаг истории без окна: режим самой комнаты. Кнопка «назад» (и close()) выходит из него — тогда вызывается onClose. */
export function openStep(hash: string, onClose: () => void): Layer {
  const entry: Entry = {
    el: document.createElement('span'), closed: false, onClose, opener: null, step: true,   // el в страницу не вставляется: он нужен лишь затем, чтобы шаг был устроен как слой
    close() { const i = stack.indexOf(entry); if (i >= 0) history.go(i - stack.length); },
  };
  stack.push(entry);
  history.pushState({ layers: stack.length }, '', '#' + hash);
  return entry;
}

/** Сообщает, сколько слоёв открыто: комната под ними замирает и не ловит нажатия. Возвращает отписку. */
export function onLayers(fn: (count: number) => void): () => void {
  watchers.add(fn);
  return () => { watchers.delete(fn); };
}

/** Что было в адресе после # при входе (например #letter), и чистая отправная точка истории. */
export function takeStartHash(): string {
  const raw = location.hash.slice(1);
  const old = new URLSearchParams(raw), tune = old.get('g');
  if (tune) {   // старая ссылка на мелодию выглядела как …#n=имя&g=рисунок — переводим в новый вид, чтобы она открылась
    const query = new URLSearchParams(location.search);
    query.set('tune', tune);
    query.set('name', old.get('n') ?? '');
    history.replaceState({ layers: 0 }, '', location.pathname + '?' + query.toString());
    return 'paint';
  }
  history.replaceState({ layers: 0 }, '', location.pathname + location.search);
  try { return decodeURIComponent(raw); } catch { return ''; }
}
